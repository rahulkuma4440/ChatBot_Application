const patterns = [
    { regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, replacement: '[REDACTED-EMAIL]' },
    { regex: /(\+?\d{1,3}[\s-]?)?(\(?\d{3}\)?[\s-]?)?\d{3}[\s-]?\d{4}/g, replacement: '[REDACTED-PHONE]' },
    { regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED-CARD]' },
    { regex: /\b\d{3}-\d{2}-\d{4}\b/g, replacement: '[REDACTED-SSN]' },
];

export const redactPII = (text) => {
    if (!text) return text;
    let redacted = text;
    for (const { regex, replacement } of patterns) {
        redacted = redacted.replace(regex, replacement);
    }
    return redacted;
};
