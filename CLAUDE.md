# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` - Start development server with Turbopack
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run test` - Run Vitest tests
- `npm run setup` - Install dependencies, generate Prisma client, run migrations
- `npm run db:reset` - Reset database with Prisma migrate

## Architecture

### Overview

UIGen is an AI-powered React component generator with live preview. Users chat with an AI to generate components, which are displayed in a live preview window and editable in a code editor.

### Core Systems

**Virtual File System** (`src/lib/file-system.ts`)
- In-memory file system for storing generated React components
- Never writes to disk - all files exist only in memory/DB
- Supports CRUD operations: create, read, update, delete, rename files and directories
- `VirtualFileSystem` class manages files as a Map of FileNode objects
- Serializes to/from JSON for database persistence
- The `fileSystem` object in `src/lib/file-system.ts` is a singleton

**File System Context** (`src/lib/contexts/file-system-context.tsx`)
- React context providing file system access to components
- Handles AI tool calls (`str_replace_editor`, `file_manager`) to modify files
- Tracks selected file for the code editor
- Auto-selects `/App.jsx` if it exists when files change

**Chat/AI Integration** (`src/app/api/chat/route.ts`)
- Next.js API route that streams AI responses using Vercel AI SDK
- Uses Anthropic Claude (claude-haiku-4-5) when `ANTHROPIC_API_KEY` is set
- Falls back to `MockLanguageModel` (`src/lib/provider.ts`) that returns static components
- Provides two tools to the AI:
  - `str_replace_editor`: Create files, replace strings, insert text, view files
  - `file_manager`: Rename/move and delete files
- Persists chat history and file state to database for authenticated users
- System prompt defined in `src/lib/prompts/generation.tsx`

**Preview System** (`src/components/preview/PreviewFrame.tsx`, `src/lib/transform/jsx-transformer.ts`)
- Renders generated components in an iframe using blob URLs
- Uses @babel/standalone to transform JSX/TypeScript to JavaScript
- Creates import maps for module resolution (supports `@/` aliases)
- Loads React and ReactDOM from esm.sh CDN
- Injects Tailwind CSS via CDN
- Handles missing imports with placeholder components
- Syntax errors are displayed in the preview pane

**Authentication** (`src/lib/auth.ts`, `src/actions/index.ts`)
- Session-based auth using jose for JWT handling
- Session stored in cookies
- bcrypt for password hashing
- Server actions for sign up, sign in, sign out
- Anonymous users can generate components but work is lost on refresh (unless localStorage is used - see `anon-work-tracker.ts`)

**Database** (`prisma/schema.prisma`)
- SQLite database via Prisma
- Models: User, Project
- Projects store serialized chat messages and file data as JSON
- Prisma client generated to `src/generated/prisma`

### Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/chat/route.ts   # AI chat API endpoint
│   ├── [projectId]/page.tsx# Project page (for logged-in users)
│   ├── page.tsx            # Home page (redirects to project if logged in)
│   ├── main-content.tsx    # Main UI layout with resizable panels
│   └── layout.tsx          # Root layout
├── components/
│   ├── auth/               # Sign in/up forms and dialog
│   ├── chat/               # Chat interface components
│   ├── editor/             # Code editor (Monaco) and file tree
│   ├── preview/            # Preview iframe component
│   └── ui/                 # shadcn/ui components
├── lib/
│   ├── contexts/           # React contexts (chat, file-system)
│   ├── prompts/            # AI system prompts
│   ├── tools/              # AI tools (str_replace, file_manager)
│   ├── transform/          # JSX transformation for preview
│   ├── file-system.ts      # Virtual file system implementation
│   ├── provider.ts         # AI model provider (Anthropic or mock)
│   ├── auth.ts             # Session management
│   └── prisma.ts           # Prisma client singleton
├── actions/                # Next.js Server Actions
└── generated/prisma/       # Generated Prisma client
```

### Key Conventions

- Uses `@/` path alias for imports from `src/`
- All imports for non-library files should use `@/` (e.g., `@/components/Button`)
- AI-generated files should always have a root `/App.jsx` as entry point
- Components use Tailwind CSS for styling
- Tests use Vitest with jsdom environment and React Testing Library
- Server actions use `"use server"` directive
- Client components use `"use client"` directive
