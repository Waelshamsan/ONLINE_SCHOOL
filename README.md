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

| Command                | Purpose                                 |
| ---------------------- | --------------------------------------- |
| `npm run start:dev`    | Start in watch mode                     |
| `npm run build`        | Compile the application                 |
| `npm run lint`         | Run ESLint                              |
| `npm run format`       | Format source, tests, JSON and Markdown |
| `npm run format:check` | Check formatting without changing files |
| `npm test`             | Run unit tests                          |
| `npm run test:cov`     | Run tests with coverage                 |

## Configuration

Configuration is loaded globally through NestJS `ConfigModule`.

| Variable   | Default       | Description         |
| ---------- | ------------- | ------------------- |
| `NODE_ENV` | `development` | Runtime environment |
| `APP_PORT` | `3000`        | HTTP listen port    |

The committed `.env.example` contains safe placeholders. The actual `.env` file is local and ignored by Git.

## Database setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL `school_db` connection string.
2. Generate the Prisma Client:

   ```bash
   npx prisma7 generate
   ```

3. Start the backend:

   ```bash
   npm run start:dev
   ```

`PrismaModule` is global and provides `PrismaService`. It reads `DATABASE_URL` through NestJS `ConfigService` and uses Prisma 7's PostgreSQL driver adapter. The generated client is produced from `prisma/schema.prisma` and is not committed. This is the initial school database connection; database-per-tenant routing remains a separate architecture concern.

## Architecture notes

- NestJS + TypeScript with strict compiler checks.
- Modular Monolith; feature modules are introduced in their respective issues.
- REST and WebSocket remain the API styles specified by Architecture v1.0.
- Prisma 7 connects to PostgreSQL through the `@prisma/adapter-pg` driver adapter.
- The generated Prisma Client is created from `prisma/schema.prisma` during installation/CI; generated output is not committed.

## Database setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL `school_db` connection string.
2. Generate the Prisma Client:

   ```bash
   npx prisma7 generate
   ```

3. Start the backend:

   ```bash
   npm run start:dev
   ```

`PrismaModule` is global and provides `PrismaService`. It reads `DATABASE_URL` from NestJS `ConfigService`. The current service represents the school database connection baseline; database-per-tenant connection routing remains a later architecture concern.
