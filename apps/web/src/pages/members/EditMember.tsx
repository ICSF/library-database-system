import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { trpc } from '../../lib/trpc';
import { getTRPCErrorMessage } from '../../lib/errors';
import { useAsyncData } from '../../hooks/useAsyncData';
import { MemberForm, type MemberFormValues } from './MemberForm';

type EditMemberData = {
  member: MemberFormValues;
  isCurrentMember: boolean;
};

export function EditMember() {
  const { memberId } = useParams();
  const {
    data,
    loading,
    error: queryError,
    setData,
  } = useAsyncData(
    async (): Promise<EditMemberData | null> => {
      if (!memberId) {
        return null;
      }

      const record = await trpc.memberById.query({ member_id: memberId });
      const { isCurrentMember, ...formValues } = record;
      return { member: formValues, isCurrentMember };
    },
    [memberId],
    'Failed to load member:',
  );
  const member = data?.member ?? null;
  const isCurrentMember = data?.isCurrentMember ?? false;
  const loadError = queryError || (!loading && data === null);
  const [formVersion, setFormVersion] = useState(0);
  const [saveStatus, setSaveStatus] = useState<
    'idle' | 'saving' | 'success' | 'error'
  >('idle');
  const [renewStatus, setRenewStatus] = useState<
    'idle' | 'renewing' | 'success' | 'already_current' | 'error'
  >('idle');
  const [yearCommentsWarning, setYearCommentsWarning] = useState<string | null>(
    null,
  );
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [renewErrorMessage, setRenewErrorMessage] = useState<string | null>(
    null,
  );

  async function handleRenew(values: MemberFormValues) {
    if (!memberId) {
      setRenewStatus('error');
      return;
    }

    setRenewStatus('renewing');
    setRenewErrorMessage(null);
    setYearCommentsWarning(null);

    try {
      const result = await trpc.renewMember.mutate({
        member_id: memberId,
        ...values,
      });
      setData({
        member: { ...values, year_comments: result.year_comments },
        isCurrentMember: true,
      });
      setFormVersion((version) => version + 1);
      setRenewStatus(result.status);
    } catch (error) {
      console.error('Failed to renew member:', error);
      setRenewStatus('error');
      setRenewErrorMessage(
        getTRPCErrorMessage(error, 'Unable to renew member.'),
      );
    }
  }

  async function handleSave(values: MemberFormValues) {
    if (!memberId) {
      setSaveStatus('error');
      return false;
    }

    setSaveStatus('saving');
    setYearCommentsWarning(null);
    setSaveErrorMessage(null);

    try {
      const result = await trpc.updateMember.mutate({
        member_id: memberId,
        ...values,
      });
      // The shared form uses default values, so refetch and remount it after
      // saving to show the database state rather than stale initial values.
      const { yearCommentsSaved, ...updatedMember } = result;
      setData({
        member: updatedMember,
        isCurrentMember: yearCommentsSaved,
      });
      setFormVersion((version) => version + 1);
      setSaveStatus('success');

      // if they have no membership row for the current year
      if (
        !result.yearCommentsSaved &&
        values.year_comments != result.year_comments
      ) {
        setYearCommentsWarning(
          `Can't update year-specific comments, as ${result.name} is not a member this year.`,
        );
      }
      return true;
    } catch (error) {
      console.error('Failed to update member:', error);
      setSaveStatus('error');
      setSaveErrorMessage(
        getTRPCErrorMessage(error, 'Unable to update member.'),
      );
      return false;
    }
  }

  return (
    <>
      <h1>Edit Member</h1>
      <p className="help">
        Here, you can edit member details. Disabling a member means that they
        are banned from borrowing books, for whatever reason. <br />
      </p>
      <p className="help">
        <Link to="/portal/members/search">&lt;= Back to Members List</Link>
      </p>
      {renewStatus === 'success' && member && (
        <p className="info">
          {member.first_name} {member.last_name} renewed successfully.
        </p>
      )}
      {renewStatus === 'already_current' && member && (
        <p className="error">
          {member.first_name} {member.last_name} is already a member this year.
        </p>
      )}
      {renewStatus === 'error' && <p className="error">{renewErrorMessage}</p>}
      {loading && <p className="help">Loading member...</p>}
      {loadError && <p className="error">Unable to load member.</p>}
      {saveStatus === 'success' && (
        <p className="info">Member updated successfully.</p>
      )}
      {saveStatus === 'success' && yearCommentsWarning && (
        <p className="error">{yearCommentsWarning}</p>
      )}
      {saveStatus === 'error' && <p className="error">{saveErrorMessage}</p>}
      {!loading && !loadError && member && (
        <MemberForm
          key={formVersion}
          initialValues={member}
          onSubmit={handleSave}
          submitLabel={
            saveStatus === 'saving' ? 'Saving changes...' : 'Save changes'
          }
          submitting={saveStatus === 'saving'}
          showDisableFields
          onRenew={isCurrentMember ? undefined : handleRenew}
        />
      )}
    </>
  );
}
