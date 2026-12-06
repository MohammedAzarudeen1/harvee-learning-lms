# **Full Stack Developer – Practical Technical Assessment**

**Company:** Harvee Designs  
**Project:** E-learning Platform  
**Position:** Full Stack Developer  
**Assessment Duration:** 48 Hours (2 Days)  
**Technology Preference:** MERN Stack (MongoDB, Express.js, React.js, Node.js)

---

## **1\. Task Overview**

You are required to develop a small E-learning application module that demonstrates your ability to build, maintain and improve a real-world E-learning platform.

The application should support Admin and Student roles, course management, online test management and student performance tracking.

At Harvee Designs, we follow an AI-first development approach. You are encouraged to use AI coding tools such as Claude Code, Cursor, GitHub Copilot or ChatGPT throughout the development process.

We want to evaluate not only your coding skills but also how effectively you use AI tools to understand requirements, plan development, generate code, debug issues, write test cases and deliver working software.

## **2\. Functional Requirements**

### **A. Authentication & Role Management**

Implement a basic authentication system with the following features:

* User registration and login.  
* Support two user roles: Admin and Student.  
* Implement JWT-based authentication.  
* Secure password storage using hashing.  
* Restrict pages and API endpoints based on user roles.  
* Implement proper authentication and authorization error handling.

### **B. Course Management (Admin)**

Admin users should be able to:

* Create new courses.  
* Edit existing courses.  
* Delete courses.  
* Add course title, description, thumbnail and status.  
* View all available courses.  
* Enable or disable courses.  
* View enrolled students for each course.

### **C. Student Dashboard**

Student users should be able to:

* View available courses.  
* View course details.  
* Enroll in available courses.  
* View their enrolled courses.  
* View basic learning progress.  
* Access their personal dashboard.

### **D. Online Test Module**

Admin functionality:

* Create and manage online tests.  
* Add multiple-choice questions.  
* Add multiple answer options for each question.  
* Define the correct answer.  
* Set the test duration.  
* Activate or deactivate tests.

Student functionality:

* View available tests.  
* Attend an online test.  
* Select answers for each question.  
* Submit test answers.  
* View automatically calculated scores.  
* View test history and previous results.

**Important Business Rules:**

* Students should not be allowed to submit the same test multiple times.  
* Students must not be able to access correct answers before submitting the test.  
* Test scores must be calculated securely on the backend.  
* Only enrolled students should be allowed to attend tests associated with their courses.

### **E. Admin Dashboard**

Display basic application statistics:

* Total number of students.  
* Total number of courses.  
* Total number of tests.  
* Total number of test attempts.  
* Recent student enrollments.  
* Recent test submissions.

Provide a simple and user-friendly dashboard.

## **3\. Technical Requirements**

### **Frontend**

Preferred technologies:

* React.js  
* JavaScript (ES6+)  
* HTML5 and CSS3  
* Responsive UI design  
* Reusable components  
* Proper form validation  
* API integration  
* Loading states and error handling

### **Backend**

Preferred technologies:

* Node.js  
* Express.js  
* RESTful API architecture  
* JWT authentication  
* Role-based authorization  
* Request validation  
* Centralized error handling  
* Secure API development

### **Database**

You can use MongoDB or MySQL.

Requirements:

* Proper database schema and relationships.  
* Appropriate data validation.  
* Avoid duplicate records.  
* Maintain data consistency.  
* Implement efficient database queries.

## **4\. AI-Assisted Development Requirements**

AI tools must be part of your development workflow.

You can use any of the following:

* Claude Code  
* Cursor  
* GitHub Copilot  
* ChatGPT  
* Claude  
* Other AI coding assistants.

You must demonstrate the following:

1. Convert the given requirements into a clear implementation plan.  
2. Write structured prompts for frontend and backend development.  
3. Use AI tools for coding, debugging and refactoring.  
4. Generate test cases using AI assistance.  
5. Review and validate AI-generated code.  
6. Identify and fix incorrect, insecure or unnecessary AI-generated code.  
7. Use AI to prepare technical documentation.

### **AI Prompt Documentation**

Maintain a separate document containing:

* AI tool name and version, if available.  
* Initial implementation prompts.  
* Follow-up prompts used for improvements.  
* Debugging prompts.  
* Testing prompts.  
* Examples of issues identified in AI-generated code and how you corrected them.

**Important:** You are responsible for the quality, security and correctness of the final code. AI-generated code will not be accepted without proper understanding and validation.

## **5\. Testing Requirements**

Test the application before submission.

Your testing should cover the following:

| Module | Test Scenarios |
| ----- | ----- |
| Authentication | Login, registration, invalid credentials |
| Authorization | Admin and Student access restrictions |
| Course Management | Create, update, delete and view courses |
| Enrollment | Course enrollment and duplicate enrollment prevention |
| Test Management | Test creation and question management |
| Test Submission | Answer submission and score calculation |
| Security | Unauthorized API access and input validation |
| Error Handling | Invalid requests and server errors |

You can use Postman, Jest, React Testing Library or any other suitable testing tools.

Provide test cases with their execution results.

## 

## 

## **6\. Security Requirements**

Implement basic security practices:

* Hash passwords securely.  
* Validate and sanitize user inputs.  
* Protect APIs using authentication middleware.  
* Implement role-based access control.  
* Prevent students from accessing admin APIs.  
* Do not expose correct answers through frontend API responses before submission.  
* Protect against unauthorized data access.  
* Store sensitive credentials in environment variables.  
* Handle authentication tokens securely.

## **7\. Expected Deliverables**

Submit the following deliverables within 48 hours:

1. Complete frontend source code.  
2. Complete backend source code.  
3. Database models or schema.  
4. API documentation.  
5. Postman collection or API testing documentation.  
6. Test cases and testing results.  
7. README file with installation and execution instructions.  
8. AI prompts and AI development workflow documentation.  
9. GitHub repository link.  
10. Screenshots or a short demo video demonstrating the completed application.

### **README Documentation Must Include**

* Project overview.  
* Technology stack.  
* Prerequisites.  
* Installation instructions.  
* Environment variable configuration.  
* Database setup.  
* Frontend execution commands.  
* Backend execution commands.  
* API endpoint details.  
* Testing instructions.

## 

## **8\. Assessment Timeline – 48 Hours**

| Activity | Timeline |
| ----- | ----- |
| Task shared with candidate | Day 1 – Start |
| Requirement analysis and planning | Day 1 |
| Frontend and backend development | Day 1 |
| Database and API integration | Day 1 |
| Testing and debugging | Day 2 |
| Documentation and final review | Day 2 |
| Final submission | Within 48 hours |

Candidates must submit their completed assignment before the 48-hour deadline.

## **9\. Evaluation Criteria**

| Evaluation Area | Weightage |
| ----- | ----- |
| Frontend development and UI quality | 15% |
| Backend and API development | 20% |
| Database design and management | 10% |
| Authentication and security | 15% |
| Functional correctness | 15% |
| Testing and debugging | 10% |
| AI prompting and code review | 10% |
| Code quality and documentation | 5% |
| **Total** | **100%** |

### **What We Expect**

We will evaluate:

* How clearly you understand and break down requirements.  
* How efficiently you use AI coding tools.  
* Your ability to write effective prompts.  
* Your understanding of frontend and backend architecture.  
* Your ability to identify and fix bugs.  
* Your approach to application security.  
* Your ability to test and validate the application.  
* Your code quality and documentation.  
* Your ability to complete the assignment within the given timeline.

## **10\. Technical Discussion & Live Coding Round**

After submission, shortlisted candidates will participate in a technical discussion and practical coding round.

During this session, we may ask you to:

* Explain your application architecture.  
* Walk through your frontend and backend code.  
* Explain your database design.  
* Demonstrate your API functionality.  
* Explain the AI prompts used during development.  
* Identify potential security issues.  
* Fix a small bug or implement a minor modification using an AI coding tool.  
* Explain how you tested your application.

The candidate must be able to explain and justify the submitted code independently.

## **11\. Important Instructions**

* The assignment must be completed within 48 hours of receiving it.  
* You are allowed to use AI coding assistants.  
* You must not submit an entire existing project or copy another candidate's work.  
* You must understand all submitted code.  
* Ensure the application runs successfully before submission.  
* Use Git for source code management.  
* Do not upload confidential information, passwords or private credentials to AI tools or public repositories.  
* Submit all required deliverables before the deadline.  
* Be prepared to demonstrate the application during the technical discussion.

## 

## 

## **12\. What We Offer**

At Harvee Designs, we believe in ownership, continuous learning and AI-driven development.

Successful candidates will get an opportunity to:

* Work on a live E-learning platform used by real students and institutions.  
* Handle real-world development requirements.  
* Work across frontend, backend, database and deployment activities.  
* Use modern AI coding tools in daily development.  
* Participate in testing, debugging and production releases.  
* Grow towards Project Lead or Tech Lead responsibilities.

---

**Final Objective**

We want to identify developers who can independently understand requirements, use AI tools effectively, build working software, identify technical issues, maintain application quality and take ownership of their deliverables.

**At Harvee Designs, we value developers who can turn requirements into reliable, tested and production-ready software — not just developers who can generate code using AI.**

