function onlyDigits(input) {
  return String(input || '').replace(/\D/g, '');
}

function isValidLuhn(cardNumber) {
  const digits = onlyDigits(cardNumber);

  if (digits.length < 12 || digits.length > 19) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);

    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

function detectCardBrand(cardNumber) {
  const number = onlyDigits(cardNumber);

  if (/^4/.test(number)) {
    return 'VISA';
  }

  if (/^(5[1-5]|2[2-7])/.test(number)) {
    return 'MASTERCARD';
  }

  if (/^3[47]/.test(number)) {
    return 'AMEX';
  }

  if (/^(588845|440647|440795|446404|457865|968208)/.test(number)) {
    return 'MADA';
  }

  return 'OTHER';
}

module.exports = {
  onlyDigits,
  isValidLuhn,
  detectCardBrand
};
