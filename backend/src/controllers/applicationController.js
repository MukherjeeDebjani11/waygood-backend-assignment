const Application = require("../models/Application");
const Program = require("../models/Program");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const { validStatusTransitions } = require("../config/constants");

const listApplications = asyncHandler(async (req, res) => {
  const { studentId, status } = req.query;
  const filters = {};

  if (studentId) {
    filters.student = studentId;
  }

  if (status) {
    filters.status = status;
  }

  const applications = await Application.find(filters)
    .populate("student", "fullName email role")
    .populate("program", "title degreeLevel tuitionFeeUsd")
    .populate("university", "name country city")
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    data: applications,
  });
});

// CREATE APPLICATION
const createApplication = asyncHandler(async (req, res) => {
  const { programId, intake } = req.body;
  const studentId = req.user._id;

  // Step 1 - Check required fields
  if (!programId || !intake) {
    throw new HttpError(400, "Program ID and intake are required.");
  }

  // Step 2 - Find the program
  const program = await Program.findById(programId);
  if (!program) {
    throw new HttpError(404, "Program not found.");
  }

  // Step 3 - Check for duplicate application
  // The unique index in Application model handles this
  // but we give a friendly error message
  const existing = await Application.findOne({
    student: studentId,
    program: programId,
    intake,
  });
  if (existing) {
    throw new HttpError(409, "You have already applied to this program for this intake.");
  }

  // Step 4 - Create the application
  const application = await Application.create({
    student: studentId,
    program: programId,
    university: program.university,
    destinationCountry: program.country,
    intake,
    status: "draft",
    timeline: [{ status: "draft", note: "Application created." }],
  });

  res.status(201).json({
    success: true,
    message: "Application created successfully.",
    data: application,
  });
});

// UPDATE APPLICATION STATUS
const updateApplicationStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, note } = req.body;

  // Step 1 - Check required fields
  if (!status) {
    throw new HttpError(400, "New status is required.");
  }

  // Step 2 - Find the application
  const application = await Application.findById(id);
  if (!application) {
    throw new HttpError(404, "Application not found.");
  }

  // Step 3 - Check if transition is valid
  // e.g. draft → submitted is valid
  // but draft → enrolled is NOT valid
  const allowedTransitions = validStatusTransitions[application.status];
  if (!allowedTransitions.includes(status)) {
    throw new HttpError(
      400,
      `Invalid status transition from "${application.status}" to "${status}". Allowed: ${allowedTransitions.join(", ") || "none"}`
    );
  }

  // Step 4 - Update status and add to timeline history
  application.status = status;
  application.timeline.push({
    status,
    note: note || `Status updated to ${status}.`,
    changedAt: new Date(),
  });

  await application.save();

  res.json({
    success: true,
    message: `Application status updated to "${status}".`,
    data: application,
  });
});

module.exports = {
  createApplication,
  listApplications,
  updateApplicationStatus,
};