const Program = require("../models/Program");
const Student = require("../models/Student");
const HttpError = require("../utils/httpError");

async function buildProgramRecommendations(studentId) {
  // Step 1 - Find the student
  const student = await Student.findById(studentId).lean();
  if (!student) {
    throw new HttpError(404, "Student not found.");
  }

  // Step 2 - Build MongoDB Aggregation Pipeline
  const recommendations = await Program.aggregate([

    // Stage 1: Filter only programs in student's target countries
    // Why? No point scoring programs the student doesn't want
    {
      $match: {
        country: { $in: student.targetCountries || [] },
      },
    },

    // Stage 2: Add a matchScore field calculated inside MongoDB
    // Why? Faster than fetching all and scoring in JavaScript
    {
      $addFields: {
        matchScore: {
          $add: [

            // +35 if country matches student's preferred countries
            {
              $cond: [
                { $in: ["$country", student.targetCountries || []] },
                35,
                0,
              ],
            },

            // +30 if field matches student's interested fields
            {
              $cond: [
                {
                  $gt: [
                    {
                      $size: {
                        $filter: {
                          input: student.interestedFields || [],
                          as: "f",
                          cond: {
                            $regexMatch: {
                              input: "$field",
                              regex: "$$f",
                              options: "i",
                            },
                          },
                        },
                      },
                    },
                    0,
                  ],
                },
                30,
                0,
              ],
            },

            // +20 if tuition is within student's budget
            {
              $cond: [
                {
                  $lte: [
                    "$tuitionFeeUsd",
                    student.maxBudgetUsd || 0,
                  ],
                },
                20,
                0,
              ],
            },

            // +10 if preferred intake is available
            {
              $cond: [
                {
                  $in: [
                    student.preferredIntake || "",
                    "$intakes",
                  ],
                },
                10,
                0,
              ],
            },

            // +5 if student's IELTS score meets minimum requirement
            {
              $cond: [
                {
                  $gte: [
                    student.englishTest?.score || 0,
                    "$minimumIelts",
                  ],
                },
                5,
                0,
              ],
            },
          ],
        },

        // Add reasons array explaining why this program was recommended
        reasons: {
          $filter: {
            input: [
              {
                $cond: [
                  { $in: ["$country", student.targetCountries || []] },
                  { $concat: ["Preferred country match: ", "$country"] },
                  "$$REMOVE",
                ],
              },
              {
                $cond: [
                  { $lte: ["$tuitionFeeUsd", student.maxBudgetUsd || 0] },
                  "Within budget range",
                  "$$REMOVE",
                ],
              },
              {
                $cond: [
                  { $in: [student.preferredIntake || "", "$intakes"] },
                  {
                    $concat: [
                      "Preferred intake available: ",
                      student.preferredIntake || "",
                    ],
                  },
                  "$$REMOVE",
                ],
              },
              {
                $cond: [
                  {
                    $gte: [
                      student.englishTest?.score || 0,
                      "$minimumIelts",
                    ],
                  },
                  "English test score meets requirement",
                  "$$REMOVE",
                ],
              },
            ],
            as: "reason",
            cond: { $ne: ["$$reason", null] },
          },
        },
      },
    },

    // Stage 3: Sort by matchScore highest first
    { $sort: { matchScore: -1 } },

    // Stage 4: Return only top 5 recommendations
    { $limit: 5 },

    // Stage 5: Shape the output — only return needed fields
    {
      $project: {
        title: 1,
        universityName: 1,
        country: 1,
        city: 1,
        field: 1,
        degreeLevel: 1,
        tuitionFeeUsd: 1,
        intakes: 1,
        minimumIelts: 1,
        scholarshipAvailable: 1,
        matchScore: 1,
        reasons: 1,
      },
    },
  ]);

  return {
    data: {
      student: {
        id: student._id,
        fullName: student.fullName,
        targetCountries: student.targetCountries,
        interestedFields: student.interestedFields,
        maxBudgetUsd: student.maxBudgetUsd,
        preferredIntake: student.preferredIntake,
      },
      recommendations,
    },
    meta: {
      totalRecommendations: recommendations.length,
      scoringCriteria: {
        countryMatch: 35,
        fieldMatch: 30,
        budgetMatch: 20,
        intakeMatch: 10,
        ieltsMatch: 5,
      },
    },
  };
}

module.exports = {
  buildProgramRecommendations,
};