"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { userService } from '../../api/services/user.service';
import { toUserListItem } from '../../features/users/mappers';
import type { UserListItem } from '../../features/users/types';
import { getLoadApiErrorMessage } from '../../api/apiResponse';
import { ROUTES } from '../../router/routes';

const UserDetailPage: React.FC = () => {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string | undefined;
  const [user, setUser] = useState<UserListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await userService.getById(id);
        if (!cancelled) {
          setUser(toUserListItem(data));
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            getLoadApiErrorMessage(err, 'Failed to load user'),
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!id) {
    router.replace(ROUTES.USERS_MANAGEMENT);
    return null;
  }

  return (
    <div className="w-full max-w-2xl mx-auto p-6">
      <Link
        href={ROUTES.USERS_MANAGEMENT}
        className="text-sm font-semibold text-slate-600 hover:text-[#101828] mb-4 inline-block"
      >
        ← Back to users
      </Link>

      {loading && <p className="text-slate-500">Loading...</p>}
      {error?.trim() ? (
        <p className="text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>
      ) : null}

      {user && !loading && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div>
            <h1 className="text-xl font-bold text-[#101828]">{user.name}</h1>
            <p className="text-sm text-slate-500">{user.userCode}</p>
          </div>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="font-semibold text-slate-500">Email</dt>
              <dd className="text-slate-800">{user.email}</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500">Role</dt>
              <dd className="text-slate-800">{user.role}</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500">Centre</dt>
              <dd className="text-slate-800">{user.centre}</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500">Line</dt>
              <dd className="text-slate-800">{user.line}</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500">Status</dt>
              <dd className="text-slate-800">{user.status}</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500">Created</dt>
              <dd className="text-slate-800">{user.created}</dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
};

export default UserDetailPage;
