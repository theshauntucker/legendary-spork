/**
 * Remove tool-call markup that a model sometimes leaves in its text.
 *
 * Seen on Dec 15 2026 in a test of the duplicate-video answer: a correct reply
 * ended with two stray closing tags ("</invoke>" and "</function_calls>") on
 * their own lines, and the visitor would have seen them. Bayda's replies are
 * plain text and markdown, so nothing she writes on purpose looks like this.
 */
export function stripToolMarkup(text: string): string {
  return (
    text
      // a complete block, together with whatever is inside it
      .replace(/<(?:antml:)?function_calls>[\s\S]*?<\/(?:antml:)?function_calls>/gi, "")
      .replace(/<(?:antml:)?invoke\b[^>]*>[\s\S]*?<\/(?:antml:)?invoke>/gi, "")
      // opening or closing tags left on their own
      .replace(/<\/?(?:antml:)?(?:function_calls|function_results|invoke|parameter)\b[^>]*>/gi, "")
  );
}
