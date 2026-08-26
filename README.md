# Paytm Wallet

A full-stack digital wallet application inspired by modern payment platforms. The application allows users to securely manage their wallet, discover other users, and perform peer-to-peer money transfers through a responsive web interface.

## Features

- User Registration and Authentication
- Secure Login System
- Wallet Balance Management
- User Search and Discovery
- Peer-to-Peer Money Transfers
- Transaction Processing
- Protected Backend APIs
- Responsive Frontend Interface

## Tech Stack

### Frontend

- React.js
- JavaScript
- HTML5
- CSS3

### Backend

- Node.js
- Express.js

### Database

- MongoDB

## Project Structure

```text
Paytm-Wallet/
│
├── backend/
│   ├── routes/
│   ├── middleware/
│   ├── db/
│   └── ...
│
├── frontend/
│   ├── src/
│   ├── components/
│   └── ...
│
└── README.md
```

## Architecture

```text
React.js Frontend
        │
        │ HTTP / REST API
        ▼
Node.js + Express.js Backend
        │
        │ Database Operations
        ▼
MongoDB Database
```

## How It Works

1. Users create an account and authenticate securely.
2. The backend validates requests and manages authenticated sessions.
3. Wallet balances are stored and managed through MongoDB.
4. Users can search for other registered users.
5. Money transfers are processed through backend APIs.
6. Wallet balances are updated after successful transactions.

## Installation

### Clone the Repository

```bash
git clone https://github.com/IceCodeIsAce/Paytm-Wallet.git
cd Paytm-Wallet
```

### Backend Setup

```bash
cd backend
npm install
npm run dev
```

### Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

### Environment Variables

Create a `.env` file inside the `backend` folder and add the required environment variables:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
PORT=5000
```

## Future Improvements

- Transaction History
- Payment Gateway Integration
- Email Notifications
- Enhanced Security Features
- Mobile Optimization
- Production Deployment

## Learning Outcomes

Through this project, I gained experience with:

- Full-Stack Web Development
- React.js Frontend Development
- REST API Development
- Node.js and Express.js
- MongoDB Database Integration
- Authentication and Authorization
- Client-Server Communication
- Transaction Handling
- Git and GitHub Version Control

## Author

**Tarush Dixit**