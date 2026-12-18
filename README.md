# G2-Game-and-GameCredits

[![Sponsor via GCash](https://raw.githubusercontent.com/princeharrusilan-hue/Chestpenser/main/docs/sponsor.svg)](https://github.com/princeharrusilan-hue/Chestpenser/blob/main/SPONSOR.md)

A responsive web application designed for seamless game credit transactions and gaming event coordination. Built using a robust stack of HTML, CSS, Bootstrap, JavaScript, PHP, and MySQL, this platform provides a secure and efficient way to manage top-ups and real-time updates for popular games

## Website screenshots

![G2 storefront with game promotions and navigation](docs/screenshots/storefront.png)

| Game catalog | Call of Duty Mobile top-up |
| :---: | :---: |
| ![Search and browse featured games](docs/screenshots/catalog.png) | ![Choose a credit package and enter a player ID](docs/screenshots/top-up.png) |


# G2 Game Store
(download and view the video to check how the website looks)
A PHP-based gaming storefront and management platform for browsing, purchasing, and managing digital games. This project includes a responsive storefront, user authentication, cart, wallet/top-up system, library access, order tracking, reviews, and an admin dashboard.

## Overview

G2 is designed as a modern game marketplace where users can:

- browse featured and searchable game listings
- add games to a cart and checkout
- top up their wallet and pay with credits
- manage a personal game library
- submit and read reviews
- access admin tools for game, user, and transaction management

The app is built for local deployment with XAMPP / PHP and a MySQL database.

## Features

### Customer features
- User registration and login
- Password recovery and security question flow
- Game catalog with search/filter support
- Cart and checkout flow
- Digital wallet / e-wallet balance
- Top-up transactions with receipt handling
- User library and purchased game access
- Reviews and ratings for games
- Responsive design for desktop and mobile

### Admin features
- Manage users
- Manage games and product listings
- View and approve/reject top-up transactions
- Monitor order activity and account status
- User profile administration

## Tech Stack

- PHP
- MySQL / MariaDB
- JavaScript
- HTML / CSS
- Bootstrap
- jQuery
- XAMPP for local development

## Project Structure

```text
G2/
├── HTML/                 # Frontend pages
├── assets/               # CSS, JS, images, uploads, receipts
├── features/             # PHP feature modules
│   ├── admin/
│   ├── auth/
│   ├── cart/
│   ├── credit_shop/
│   ├── games/
│   ├── orders/
│   ├── profile/
│   ├── reviews/
│   └── shared/
├── g2_sql.sql            # Database schema and seed data
├── printable_project_bundle.txt
├── printable_copy/       # Printable project copy
├── g2.pdf                # Project documentation/export
├── README.md             # Project overview
└── .gitignore            # Optional project ignore file
```

## Requirements

Before running the project locally, make sure you have:

- PHP 8+
- MySQL / MariaDB
- Apache server (via XAMPP/WAMP/LAMP)
- Composer (optional, if you later add dependencies)

## Local Setup

1. Clone or download this repository into your local web server directory.
   Example for XAMPP:

   ```bash
   C:\xampp\htdocs\G2
   ```

2. Start Apache and MySQL in XAMPP.

3. Create a database named `game_center` in phpMyAdmin.

4. Import the SQL file:

   ```text
   g2_sql.sql
   ```

5. Update database credentials if needed in:

   ```php
   features/shared/db.php
   ```

   Default configuration is:

   ```php
   $db   = "game_center";
   $host = "localhost";
   $user = "root";
   $pass = "";
   ```

6. Open your browser and navigate to:

   ```text
   http://localhost/G2/HTML/index.html
   ```

## Important Notes

- The app is built for a local environment and may require Apache rewrite rules or direct browser access depending on your server configuration.
- Upload folders such as avatars, receipts, and game images rely on writable directories under `assets/uploads`.
- Some pages may require the database tables created by `g2_sql.sql` to exist before use.

## Default Admin / User Flow

This project contains multiple pages for authentication and role-based access. The app is organized around a storefront flow:

- Customer visits homepage and browses games
- User registers or logs in
- Cart is managed in the storefront
- Purchases and wallet transactions are stored in the database
- Admin can review and manage transactions and users

## Author

G2 Game Store / Gaming Marketplace Project

## Future Improvements

Possible enhancements include:

- payment gateway integration
- improved security and input validation
- full admin analytics dashboard
- role-based permission checks
- better API structure and code organization
- automated tests and CI/CD

---

## Credit and AI training

© 2026 Prince Harry Silan (princeharrusilan-hue)

When sharing or presenting a permitted reuse of my work, include this credit in your README, credits, About page or accompanying documentation. Keep other contributors’ credits and identify your changes.

> Includes work by Prince Harry Silan from G2 Game Store — https://github.com/princeharrusilan-hue/G2-Game-and-GameCredits

**Do not use my work to train or fine-tune AI models or include it in training datasets without my prior written permission.** Giving credit alone does not grant permission.

[Read the full terms](LICENSE) · These terms cover only my original contributions. Earlier MIT releases retain their original permissions.
