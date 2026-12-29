import React, { useState } from 'react';
import { apiClient, ApiError } from '../../lib/apiClient';
import { Button, ErrorBanner, Modal } from '../../components/ui/Primitives';

export const JoinClassModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onJoined: (message: string) => void;
}> = ({ open, onClose, onJoined }) => {
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiClient.post<{ message: string }>('/classes/join', {
        join_code: joinCode.trim(),
      });
      setJoinCode('');
      onJoined(res.message);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not join class right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Join a Class">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-[14px] text-[#526B5D] leading-relaxed">
          Enter the invite code shared by your instructor to enroll and access published study materials.
        </p>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        <div>
          <label htmlFor="class-join-code" className="block text-[13px] font-medium text-[#344E41] mb-1.5">
            Class invite code
          </label>
          <input
            id="class-join-code"
            type="text"
            required
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Enter class code"
            className="w-full rounded-lg border border-[#344E41]/20 bg-[#FAF9F2]/50 px-3.5 py-2.5 font-mono text-[14px] uppercase tracking-wide text-[#344E41] placeholder:normal-case placeholder:font-sans focus:border-[#84A98C] focus:bg-white"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting || !joinCode.trim()}>
            {submitting ? 'Joining...' : 'Join class'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
