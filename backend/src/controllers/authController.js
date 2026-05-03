const jwt = require("jsonwebtoken");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const Student = require("../models/Student");
const env = require("../config/env");

// REGISTER
const register = asyncHandler(async (req, res) => {
  const { fullName, email, password } = req.body;

  // Step 1 - Check if all fields are provided
  if (!fullName || !email || !password) {
    throw new HttpError(400, "Full name, email and password are required.");
  }

  // Step 2 - Check if student already exists
  const existingStudent = await Student.findOne({ email });
  if (existingStudent) {
    throw new HttpError(409, "Email already registered.");
  }

  // Step 3 - Create new student (password auto-hashed by model)
  const student = await Student.create({ fullName, email, password });

  // Step 4 - Generate JWT token
  const token = jwt.sign({ sub: student._id }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

  // Step 5 - Send response
  res.status(201).json({
    success: true,
    message: "Registration successful.",
    token,
    student: {
      id: student._id,
      fullName: student.fullName,
      email: student.email,
      role: student.role,
    },
  });
});

// LOGIN
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Step 1 - Check if fields are provided
  if (!email || !password) {
    throw new HttpError(400, "Email and password are required.");
  }

  // Step 2 - Find student by email
  const student = await Student.findOne({ email });
  if (!student) {
    throw new HttpError(401, "Invalid email or password.");
  }

  // Step 3 - Compare password
  const isPasswordCorrect = await student.comparePassword(password);
  if (!isPasswordCorrect) {
    throw new HttpError(401, "Invalid email or password.");
  }

  // Step 4 - Generate JWT token
  const token = jwt.sign({ sub: student._id }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

  // Step 5 - Send response
  res.status(200).json({
    success: true,
    message: "Login successful.",
    token,
    student: {
      id: student._id,
      fullName: student.fullName,
      email: student.email,
      role: student.role,
    },
  });
});

// ME - Get logged in student profile
const me = asyncHandler(async (req, res) => {
  // req.user is already set by auth middleware
  res.status(200).json({
    success: true,
    student: req.user,
  });
});

module.exports = { register, login, me };
