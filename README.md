# SigmaGPT – AI-Powered Chat Application

An AI-powered conversational platform built with React, Node.js, Express, MongoDB, and Google's Gemini API. SigmaGPT provides an interactive chat experience with secure user authentication, persistent conversations, and a responsive interface.

<p align="center">
  <strong>Chat • Learn • Explore • Create</strong>
</p>

---

## Overview

SigmaGPT is a full-stack AI chat application that allows users to interact with an AI assistant through a clean and intuitive interface.

Users can create accounts, securely log in, start conversations, revisit previous chats, and manage their conversation history. The application uses Google's Gemini API to generate intelligent responses and MongoDB to persist user and conversation data.

## Features

### Authentication & Security

- User registration and login.
- Password hashing using bcrypt.
- JWT-based authentication.
- Access-token and refresh-token authentication.
- Secure HTTP-only cookies.
- Refresh-token rotation and reuse detection.
- CSRF protection.
- Protected API routes.
- User-specific conversation access.
- Authentication rate limiting.

### AI Chat

- AI-powered conversations using Google Gemini.
- Persistent conversation history.
- Create new conversations.
- Open previous conversations.
- Delete conversations.
- User-specific chat history.

### User Interface

- Modern dark-themed interface.
- Responsive layout.
- Interactive chat experience.
- Conversation sidebar.
- Login and registration pages.
- Loading and error states.

---

## Tech Stack

| Category          | Technologies                     |
| ----------------- | -------------------------------- |
| Frontend          | React.js, Vite                   |
| Backend           | Node.js, Express.js              |
| Database          | MongoDB Atlas, Mongoose          |
| AI Integration    | Google Gemini API                |
| Authentication    | JWT, Passport.js, Passport Local |
| Password Security | bcryptjs                         |
| Security          | Helmet, CORS, CSRF Protection    |
| Rate Limiting     | express-rate-limit               |
| API Communication | Fetch API, REST APIs             |
| Deployment        | Vercel, Render                   |
| Version Control   | Git, GitHub                      |

---

## Project Architecture

```text
SigmaGPT/
├── Backend/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── utils/
│   ├── scripts/
│   ├── server.js
│   ├── package.json
│   └── .env.example
│
├── Frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── utils/
│   │   ├── pages/
│   │   └── assets/
│   ├── index.html
│   ├── package.json
│   └── vercel.json
│
└── README.md
```

_This is an architectural overview. Your actual folder structure may contain additional files or different component names._

---

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/Pranav-Ambre/SigmaGPT.git
cd SigmaGPT
```

### 2. Backend Setup

```bash
cd Backend
npm install
```

Create a `.env` file inside the `Backend` directory:

```env
NODE_ENV=development
PORT=8080

MONGODB_URI=your_mongodb_connection_string

JWT_ACCESS_SECRET=your_access_token_secret
JWT_REFRESH_SECRET=your_refresh_token_secret
CSRF_SECRET=your_csrf_secret

CLIENT_URL=http://localhost:5173

GEMINI_API_KEY=your_gemini_api_key
```

Start the backend using the script defined in `Backend/package.json`:

```bash
npm start
```

The backend should be available at `http://localhost:8080`.

### 3. Frontend Setup

Open a new terminal:

```bash
cd Frontend
npm install
```

For local development, if your frontend API utility uses `VITE_API_URL`, create `Frontend/.env`:

```env
VITE_API_URL=http://localhost:8080
```

Start the frontend:

```bash
npm run dev
```

The frontend should be available at `http://localhost:5173`.

---

## Environment Variables

Never commit `.env` files or expose private credentials in frontend code.

| Variable                     | Description                                                    |
| ---------------------------- | -------------------------------------------------------------- |
| `NODE_ENV`                   | Application environment                                        |
| `PORT`                       | Backend server port                                            |
| `MONGODB_URI`                | MongoDB connection string                                      |
| `JWT_ACCESS_SECRET`          | Access-token signing secret                                    |
| `JWT_REFRESH_SECRET`         | Refresh-token signing secret                                   |
| `CSRF_SECRET`                | CSRF protection secret                                         |
| `CLIENT_URL` / `CLIENT_URLS` | Allowed frontend origin(s), according to backend configuration |
| `GEMINI_API_KEY`             | Google Gemini API key                                          |
| `VITE_API_URL`               | Optional frontend API URL for local development                |

Use different, high-entropy secrets for access tokens, refresh tokens, and CSRF protection.

For production, configure backend secrets in Render Environment Variables. Do not expose server secrets through Vite environment variables.

---

## API Endpoints

### Authentication APIs

| Method | Endpoint               | Description            |
| ------ | ---------------------- | ---------------------- |
| GET    | `/api/auth/csrf-token` | Generate CSRF token    |
| POST   | `/api/auth/register`   | Register a new user    |
| POST   | `/api/auth/login`      | Authenticate user      |
| POST   | `/api/auth/refresh`    | Refresh access token   |
| GET    | `/api/auth/me`         | Get authenticated user |
| POST   | `/api/auth/logout`     | Log out user           |

### Chat APIs

| Method | Endpoint                | Description                 |
| ------ | ----------------------- | --------------------------- |
| GET    | `/api/thread`           | Get user's conversations    |
| GET    | `/api/thread/:threadId` | Get a specific conversation |
| POST   | `/api/chat`             | Send a message to the AI    |
| DELETE | `/api/thread/:threadId` | Delete a conversation       |

Chat endpoints and authentication endpoints that modify data require authentication and CSRF protection as configured by the backend.

---

## Deployment

SigmaGPT uses the following deployment architecture:

```text
        User / Browser
              |
              v
       Vercel Frontend
              |
              | /api/*
              v
        Render Backend
              |
        +-----+------+
        |            |
        v            v
    MongoDB       Gemini API
     Atlas
```

### Frontend – Vercel

1. Import the GitHub repository into Vercel.
2. Set the Root Directory to `Frontend`.
3. Set the build command to `npm run build`.
4. Set the output directory to `dist`.
5. Configure the `/api/*` rewrite to forward requests to the Render backend.
6. Deploy the project.

For the same-origin production rewrite architecture, do not configure `VITE_API_URL` in production.

### Backend – Render

1. Create a new Web Service.
2. Connect your GitHub repository.
3. Set the Root Directory to `Backend`.
4. Configure the build and start commands according to `Backend/package.json`.
5. Add the required production environment variables.
6. Set `NODE_ENV=production`.
7. Deploy the backend.

Ensure the production frontend uses the correct backend rewrite destination.

---

## Security Practices

- Passwords are hashed before database storage.
- JWT tokens are stored in HTTP-only cookies.
- Refresh-token rotation helps reduce token-reuse risks.
- CSRF protection is applied to state-changing requests.
- Helmet provides HTTP security headers.
- Rate limiting helps protect authentication endpoints.
- CORS is restricted to intended frontend origins.
- User-specific database queries protect conversation ownership.
- Environment variables keep private credentials outside source control.

---

## Testing

Before deploying changes, verify:

- User registration and login.
- Invalid credential handling.
- Session persistence after browser refresh.
- Logout and protected-route behavior.
- Access-token refresh.
- Conversation creation and retrieval.
- Sending messages and receiving Gemini responses.
- Conversation deletion.
- User isolation between separate accounts.

---

## Future Improvements

- Streaming AI responses.
- Markdown rendering and code syntax highlighting.
- Regenerate AI responses.
- Edit and resend messages.
- Search conversation history.
- Conversation renaming.
- File and image uploads.
- Multiple AI model support.
- Export conversations.
- Improved mobile experience.

---

## Author

**Pranav Ambre**

- GitHub: [@Pranav-Ambre](https://github.com/Pranav-Ambre)
- Project Repository: [SigmaGPT](https://github.com/Pranav-Ambre/SigmaGPT)

---

## License

This project is available for educational and personal development purposes. Add an explicit license file if you intend to grant others reuse or redistribution rights.

<p align="center">
  <strong>Built with ❤️ by Pranav Ambre</strong>
</p>
