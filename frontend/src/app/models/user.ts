export interface User {
  readonly userId: string;
  readonly email: string;
  readonly password: string;
  readonly fullname: string;
  readonly role: string;
  readonly phone: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface RegisterRequest {
  readonly fullname: string;
  readonly email: string;
  readonly password: string;
  readonly phone: string;
  readonly role: string;
}

export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}