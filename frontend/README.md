# EduTrack Frontend

A responsive HTML, CSS and vanilla JavaScript admin interface for the EduTrack Student Management System.

## Pages
- `index.html` — admin sign-in demo screen
- `dashboard.html` — student count and recent student records
- `students.html` — search, course filter, add, edit, delete and CSV export interface

## Run
1. Start MongoDB.
2. Start the Express backend on port `5000`.
3. Open the frontend through a local web server (for example VS Code Live Server), not by double-clicking the HTML files.
4. Keep the API URL in `js/config.js` set to `http://localhost:5000`.
5. If frontend and backend use different origins, enable CORS in Express. Alternatively, serve the frontend from Express on the same origin.

## Backend endpoints expected
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/students` | List students (already present in the starter backend) |
| POST | `/students` | Add student (already present in the starter backend) |
| PUT | `/students/:id` | Update student (to be implemented in backend) |
| DELETE | `/students/:id` | Delete student (to be implemented in backend) |

Student fields used by the UI: `name`, `email`, `course`, `age`.

## Important demo limitations
- The sign-in page currently performs frontend-only form validation and creates a browser session flag. It is not secure authentication and must not be used for production or represented as a completed authentication system.
- Teachers, courses and attendance are shown as planned modules; they are not implemented.
- Edit and delete UI actions require the PUT and DELETE backend endpoints listed above.
