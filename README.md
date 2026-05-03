# Waygood Backend Assignment

A backend system for a study-abroad platform built with Node.js, Express, and MongoDB.

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose
- **Authentication**: JWT + bcrypt
- **Caching**: In-memory cache service

## Getting Started

### Prerequisites
- Node.js v18+
- MongoDB (local or Atlas)

### Installation

```bash
git clone https://github.com/YOUR_USERNAME/waygood-backend-assignment.git
cd waygood-backend-assignment/backend
npm install
```

### Environment Setup

Create a `.env` file in the `backend` folder:

```env
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/waygood-evaluation
JWT_SECRET=your_long_secret_here
JWT_EXPIRES_IN=1d
CACHE_TTL_SECONDS=300
```

### Seed the Database

```bash
node src/scripts/seed.js
```

### Start the Server

```bash
node src/server.js
```

Server runs on `http://localhost:4000`

---

## API Endpoints

### Auth
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | /api/auth/register | Register new student | No |
| POST | /api/auth/login | Login | No |
| GET | /api/auth/me | Get profile | Yes |

### Universities
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | /api/universities | List with filters | No |
| GET | /api/universities/popular | Top 6 popular | No |

### Programs
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | /api/programs | List with filters | No |

### Recommendations
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | /api/recommendations/:studentId | Get recommendations | No |

### Applications
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | /api/applications | List applications | Yes |
| POST | /api/applications | Create application | Yes |
| PATCH | /api/applications/:id/status | Update status | Yes |

---

## Features Implemented

### 1. Authentication & Security
- JWT based authentication
- Password hashing with bcrypt
- Protected routes via auth middleware
- Token expiry handling

### 2. University & Program Discovery
- Filter by country, field, degree level, intake, budget
- Keyword search across name, city, country
- Pagination and sorting
- Consistent API response format

### 3. Recommendation Engine
- Built using MongoDB Aggregation Pipeline
- Scores programs based on:
  - Country match: 35 points
  - Field match: 30 points
  - Budget match: 20 points
  - Intake match: 10 points
  - IELTS score match: 5 points
- Returns top 5 matches with reasons

### 4. Application Workflow
- Create applications with duplicate prevention
- Valid status transitions enforced:
  ```
  draft → submitted
  submitted → under-review → offer-received → visa-processing → enrolled
  Any stage → rejected
  ```
- Full timeline history tracked per application

### 5. Performance & Optimization
- In-memory caching for popular universities API
- Cache TTL: 300 seconds (5 minutes)
- MongoDB indexes on frequently queried fields:
  - `country`, `field`, `degreeLevel`, `tuitionFeeUsd` on Programs
  - `country`, `popularScore` on Universities
  - Compound unique index on Applications (student + program + intake)
  - Text index on Universities for keyword search

---

## Architecture Decisions

### Why JWT over Sessions?
JWT is stateless — no server-side session storage needed. Better for scalable APIs.

### Why In-memory Cache over Redis?
Redis requires extra infrastructure setup. For this scale, in-memory cache achieves the same goal with zero overhead. Redis would be the next step for production.

### Why MongoDB Aggregation for Recommendations?
Processing data inside MongoDB is faster than fetching all records and scoring in JavaScript. The aggregation pipeline filters, scores, sorts and limits — all in one database operation.

### Why Compound Index on Applications?
The unique index `{ student, program, intake }` enforces duplicate prevention at the database level — more reliable than application-level checks alone.

---

## Assumptions

- A student can apply to the same program for different intakes
- Recommendations require the student to have filled target countries in their profile
- Counselors and students share the same auth system with different roles
- CACHE_TTL_SECONDS applies to popular universities endpoint only

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| PORT | Server port | 4000 |
| MONGODB_URI | MongoDB connection string | localhost |
| JWT_SECRET | Secret for signing tokens | - |
| JWT_EXPIRES_IN | Token expiry | 1d |
| CACHE_TTL_SECONDS | Cache duration in seconds | 300 |
