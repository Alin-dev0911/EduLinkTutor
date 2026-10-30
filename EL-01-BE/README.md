# EL-01-BE

A backend API for an educational platform with user management and wallet functionality.

## Features

### User Management
- User registration and authentication
- Role-based access control (SPADMIN, ADMIN, TUTOR, STUDENT)
- User profile management

### Wallet System
- Automatic wallet creation for new users
- Transaction management (deposits, withdrawals, payments, refunds, bonuses)
- Balance tracking
- Transaction history

## API Endpoints

### Users
- `POST /api/v1/users/register` - Register a new user
- `POST /api/v1/users/login` - User login
- `POST /api/v1/users/logout` - User logout
- `GET /api/v1/users/:id` - Get user by ID
- `GET /api/v1/users/:id/wallet` - Get user's wallet

### Wallets
- `POST /api/v1/wallet` - Create a wallet for a user
- `GET /api/v1/wallet` - Get all wallets
- `GET /api/v1/wallet/:id` - Get wallet by ID
- `GET /api/v1/wallet/user/:userId` - Get wallet by user ID
- `PUT /api/v1/wallet/:id` - Update wallet
- `DELETE /api/v1/wallet/:id` - Delete wallet

### Transactions
- `POST /api/v1/wallet/transactions` - Create a transaction
- `GET /api/v1/wallet/:walletId/transactions` - Get wallet transactions
- `GET /api/v1/wallet/:walletId/balance` - Get wallet balance

## Wallet Features

### Automatic Wallet Creation
When a new user is created (either through registration or admin creation), a wallet is automatically created with:
- Initial balance: 0 VND
- Currency: VND (Vietnamese Dong)
- Status: Active

### Transaction Types
- **DEPOSIT**: Add money to wallet
- **WITHDRAWAL**: Remove money from wallet (requires sufficient balance)
- **PAYMENT**: Payment for services
- **REFUND**: Refund for payments
- **BONUS**: Bonus credits

### Transaction Status
- **PENDING**: Transaction is being processed
- **COMPLETED**: Transaction completed successfully
- **FAILED**: Transaction failed
- **CANCELLED**: Transaction was cancelled

## Getting Started

1. Install dependencies:
```bash
bun install
```

2. Set up environment variables (create a `.env` file)

3. Start the development server:
```bash
bun run dev
```

## Database Schema

### User
- `username`: Unique username
- `name`: Full name
- `email`: Unique email address
- `password`: Hashed password
- `typeAccount`: User role (SPADMIN, ADMIN, TUTOR, STUDENT)
- `phone`: Phone number
- `activateStatus`: Account status (ACTIVE, INACTIVE)

### Wallet
- `userId`: Reference to user
- `balance`: Current balance (default: 0)
- `currency`: Currency code (default: VND)
- `isActive`: Wallet status (default: true)

### Transaction
- `walletId`: Reference to wallet
- `amount`: Transaction amount
- `type`: Transaction type
- `description`: Optional description
- `status`: Transaction status
- `referenceId`: Optional reference ID

## Technologies Used

- **Runtime**: Bun
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose
- **Validation**: Zod
- **Authentication**: JWT
- **Caching**: Redis
- **Language**: TypeScript
