# CloudKitchen Pro – Recipe & Inventory Management Platform

CloudKitchen Pro is a full-stack web application designed to help restaurants, chefs, and kitchen managers efficiently manage their recipes, ingredient inventory, and daily operations through a clean, modern interface.

The platform consists of an Angular frontend and a Node.js/Express backend, enabling secure user authentication, role-based access control, and real-time data interaction between the UI and server.

---

## Features

### User Authentication

- Secure registration and login
- Role-based access control (`admin`, `chef`, `manager`)
- Route protection with Angular Guards

### Dashboard

- Displays key statistics and quick links after login

### Recipe Management (Chef only)

- Create, view, edit, and delete recipes
- Manage ingredients, prep time, and instructions

### Inventory Management

- Track ingredient stock with location and quantity
- Add or update inventory items
- Accessible to admin, chef, and manager roles

---

## Frontend Stack

- **Framework:** Angular 20 (Standalone Components, Signals API, Modern Control Flow)
- **Routing:** Angular Router with guards and role-based route data
- **UI:** Bootstrap 5 + Font Awesome
- **Build:** Angular CLI

---

## Backend Stack

- **Runtime:** Node.js + Express
- **Database:** MongoDB with Mongoose
- **Security:** bcrypt for passwords, JWT authentication
- **RESTful APIs:** For user, recipe, and inventory operations

---

## Setup

cd frontend
npm install

cd ../backend
npm install

## Running the App

cd backend
npm start

cd frontend
ng serve
