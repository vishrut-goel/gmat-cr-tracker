# GMAT Critical Reasoning Practice Tracker

A web application for tracking progress and personal notes while practicing official GMAT Critical Reasoning questions.

## Problem

When practicing GMAT CR questions, students need a way to:
- Track which questions they've completed
- Keep personal notes and takeaways for each question
- Access their progress across different devices and browsers
- Filter and search through 1300+ official questions by type and difficulty

## Solution

This app provides a clean, paginated interface to browse official GMAT CR questions with:
- ✅ Done/Not done checkboxes for each question
- 📝 Personal notes section per question
- 🔍 Filter by question type and difficulty
- 🔎 Search by question text or number
- 💾 Persistent storage via Supabase (syncs across devices)

## Tech Stack

- **Frontend**: React + TypeScript + Vite
- **Backend**: Supabase (PostgreSQL database)
- **Deployment**: Vercel
