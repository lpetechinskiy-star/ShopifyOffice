import { z } from "zod";

/**
 * Validation messages in Russian. Imported for its side effect by every
 * module whose zod errors can reach the user (forms, actions, the worker).
 */
z.config(z.locales.ru());
