import * as v from 'valibot';

const EmailSchema = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty('Email is required'),
  v.email('Please enter a valid email address'),
  v.maxLength(254, 'Email must be no more than 254 characters long'),
);

const PasswordSchema = v.pipe(v.string(), v.nonEmpty('Password is required'));

export const LoginInputSchema = v.object({
  email: EmailSchema,
  password: PasswordSchema,
});
