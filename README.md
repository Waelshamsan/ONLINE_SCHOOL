# ONLINE SCHOOL — Backend

NestJS backend for the Online School Management System. The backend follows the **Modular Monolith** architecture defined in [Architecture v1.0](DOCS/architecture.md).

## Requirements

- Node.js 24 LTS
- npm 10 or later

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

   Keep real secrets in the ignored `.env` file. Never commit it.

3. Start the development server:

   ```bash
   npm run start:dev
   ```

4. Open [http://localhost:3000](http://localhost:3000). The endpoint returns `Hello World`.

## Available scripts

| Command                    | Purpose                                      |
| -------------------------- | -------------------------------------------- |
| `npm run start:dev`       | Start in watch mode                          |
| `npm run build`           | Compile the application                     |
| `npm run lint`            | Run ESLint                                   |
| `npm run format`          | Format source, tests, JSON and Markdown      |
| `npm run format:check`    | Check formatting without changing files     |
| `npm test`                | Run unit tests                               |
| `npm run test:cov`        | Run tests with coverage                      |

## Configuration

Configuration is loaded globally through NestJS `ConfigModule`.

| Variable       | Default         | Description       |
| -------------- | --------------- | ----------------- |
| `NODE_ENV`    | `development`  | Runtime environment |
| `APP_PORT`    | `3000`        | HTTP listen port  |

The committed `.env.example` contains safe defaults. The actual `.env` file is local and ignored by Git.

## Architecture notes

- NestJS + TypeScript with strict compiler checks.
- Modular Monolith; feature modules are introduced in their respective issues.
- REST and WebSocket remain the API styles specified by Architecture v1.0.
- This foundation issue intentionally does not introduce Prisma, PostgreSQL, Redis, or other later-phase integrations.
