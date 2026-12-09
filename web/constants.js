// Shared Constants
// This module exports all shared constants used throughout the application.
// This provides a single source of truth for magic strings and default values.

// Re-export DEFAULT_CLASS_START_DATE from where it is defined (business-days.js
// has no imports), so this module stays free of the database layer.
export { DEFAULT_CLASS_START_DATE } from './business-days.js';

// Lesson-related constants
export const DEFAULT_LESSON_TITLE = "Empty Lesson";
export const UNTITLED_LESSON = "(Untitled)";
export const UNTITLED_LESSON_LOWERCASE = "(untitled)"; // Used in some places
export const NO_CONTENT_SELECTED = "(No content selected)";

// Content-related constants
export const CONTENT_NOT_FOUND = "Content not found.";
export const NO_CONTENT_FOR_TODAY = "No content for today.";

// Page-related constants
export const DEFAULT_PAGE_TITLE = "Empty Page";
export const UNTITLED_PAGE_LOWERCASE = "(untitled)";
export const PAGE_NOT_FOUND = "Page not found.";

// Question-related constants
export const QUESTION_NOT_FOUND = "Question not found.";

// Practice Set-related constants
export const DEFAULT_PRACTICE_SET_TITLE = "Empty Practice Set";
export const UNTITLED_PRACTICE_SET_LOWERCASE = "(untitled)";
export const PRACTICE_SET_NOT_FOUND = "Practice set not found.";

// Database path constants
export const DB_PATHS = {
	SCHEDULE: "schedule/",
	CONTENT: "content/",
	CLASSES: "classes/",
};

/**
 * Build a database path from path segments
 * @param {...string} segments - Path segments to join together
 * @returns {string} The joined path string
 * @example
 * buildPath("schedule", "class1", "0") // Returns "schedule/class1/0"
 */
export function buildPath(...segments) {
	return segments.filter(Boolean).join("/");
}

