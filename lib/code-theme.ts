import { createCssVariablesTheme } from 'shiki/core';

/**
 * Code in the colours meetingbaas.com uses. The theme only names variables; the
 * colours are the `--code-*` ones in styles/globals.css.
 */
export const codeTheme = createCssVariablesTheme({
  name: 'meeting-baas',
  variablePrefix: '--code-',
  fontStyle: false,
});

/** Code sits on ink in both themes, so both use the same colours. */
export const codeThemes = { light: codeTheme, dark: codeTheme };
