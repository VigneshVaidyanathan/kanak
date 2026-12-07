'use client';

import { api } from '@kanak/convex/src/_generated/api';
import { useAuthActions } from '@convex-dev/auth/react';
import { setupSchema } from '@kanak/shared';
import { Button, Input, Label, Spinner } from '@kanak/ui';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function SetupPage(): JSX.Element {
  const router = useRouter();
  const { signIn } = useAuthActions();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const hasUsers = useQuery(api.users.hasUsers, {});
  const claimFirstAdmin = useMutation(api.users.claimFirstAdmin);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const checkingSetup = isLoading || hasUsers === undefined;

  // Setup is a one-time page: once an account exists, it is just a login page.
  useEffect(() => {
    if (isAuthenticated || hasUsers === true) {
      router.replace(isAuthenticated ? '/' : '/auth');
    }
  }, [isAuthenticated, hasUsers, router]);

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const validatedData = setupSchema.parse({ email, password });

      await signIn('password', { ...validatedData, flow: 'signUp' });

      // The first account owns the instance. claimFirstAdmin is a no-op once
      // any admin exists, so a second caller cannot promote itself.
      await claimFirstAdmin({});

      router.push('/');
    } catch (err: any) {
      setError(err.message || 'An error occurred during setup');
    } finally {
      setLoading(false);
    }
  };

  // Show loading state while checking setup status
  if (checkingSetup) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted">
        <div>
          <Spinner />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted">
      <div className="max-w-md w-full space-y-8 p-8 bg-card rounded-lg shadow-md">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-foreground">
            Setup your account
          </h2>
        </div>
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="bg-destructive/10 border border-destructive/30 text-destructive px-4 py-3 rounded">
              {error}
            </div>
          )}
          <div className="space-y-4">
            <div>
              <Label htmlFor="email">Email address</Label>
              <p className="text-sm text-muted-foreground mt-1 mb-2">
                Enter your email address. This will be used to sign in to your
                account.
              </p>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <p className="text-sm text-muted-foreground mt-1 mb-2">
                Choose a secure password. It must be at least 6 characters long.
              </p>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Creating user...' : 'Create a user'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
