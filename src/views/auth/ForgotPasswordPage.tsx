"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ROUTES } from '../../router/routes';
import { authService } from '../../api/services/auth.service';
import { getApiErrorMessage } from '../../api/apiResponse';
import { isEmail, isRequired } from '../../utils/validators';
import opalImg from '../../assets/images/opal_img.svg';

const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');

    if (!isRequired(email)) {
      setEmailError('Email is required');
      return;
    }
    if (!isEmail(email)) {
      setEmailError('Please enter a valid email address');
      return;
    }

    setIsLoading(true);
    try {
      await authService.forgotPassword(email.trim().toLowerCase());
      setSubmitted(true);
      toast.success('If an account exists, reset instructions have been sent.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to process request'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F8F9] px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-100 p-8">
        <div className="flex justify-center mb-6">
          <img src={opalImg.src ?? opalImg} alt="Ivis Opal" className="h-10" />
        </div>
        <h1 className="text-xl font-bold text-[#101828] text-center mb-1">Forgot password</h1>
        <p className="text-sm text-slate-500 text-center mb-6">
          Enter your email and we will send reset instructions if the account exists.
        </p>

        {submitted ? (
          <div className="text-center space-y-4">
            <p className="text-sm text-slate-600">
              Check your inbox for further steps. You can close this page or return to login.
            </p>
            <Link
              href={ROUTES.LOGIN}
              className="inline-block w-full py-2.5 bg-[#101828] text-white font-semibold rounded-lg text-center hover:bg-neutral-800 transition-colors"
            >
              Back to login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@ivis.gov.om"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-slate-400"
              />
              {emailError && <p className="mt-1 text-sm text-red-600">{emailError}</p>}
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 bg-[#101828] text-white font-semibold rounded-lg hover:bg-neutral-800 transition-colors disabled:opacity-60"
            >
              {isLoading ? 'Sending...' : 'Send reset link'}
            </button>
            <Link
              href={ROUTES.LOGIN}
              className="block text-center text-sm font-semibold text-slate-600 hover:text-[#101828]"
            >
              Back to login
            </Link>
          </form>
        )}
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
