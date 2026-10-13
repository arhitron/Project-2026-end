const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(email) {
    if (!email) return true;
    return EMAIL_REGEX.test(email);
}

function validatePassword(password) {
    return password && password.length >= 6;
}

function validateLength(value, max) {
    if (value === undefined || value === null) return true;
    return String(value).length <= max;
}

function cleanString(value) {
    if (value === undefined || value === null) return value;
    return String(value).trim();
}

module.exports = { validateEmail, validatePassword, validateLength, cleanString };