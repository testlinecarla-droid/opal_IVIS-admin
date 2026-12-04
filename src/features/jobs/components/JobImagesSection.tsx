"use client";

import React, { useRef, useState } from 'react';
import { toast } from 'sonner';
import { jobService } from '@/features/jobs/api/jobs.api';
import { getApiErrorMessage } from '@/lib/apiResponse';
import { resolveAssetUrl } from '@/lib/assetUrl';
import { CameraCaptureModal } from '@/components/ui/CameraCaptureModal';
import type { ApiJob, ApiJobImage } from '@/types/job.interface';
import { formatDateTime } from '@/utils/format';

type AnprCapture = NonNullable<ApiJob['anprCapture']>;

interface JobImagesSectionProps {
  jobId: string;
  /** The ANPR capture linked to the job (null when none is linked). */
  anprCapture: AnprCapture | null;
  images: ApiJobImage[];
  onImagesChanged: () => void;
}

/**
 * Why an ANPR tile is empty. Each case points at a different place to look:
 * no capture linked (our side), camera sent no image (camera side), or the
 * image file is missing on the server (our side).
 */
function emptyReason(
  capture: AnprCapture | null,
  kind: 'plate' | 'scene',
): { title: string; detail: string; tone: 'warn' | 'error' } {
  if (!capture) {
    return {
      title: 'No ANPR capture linked',
      detail: 'This job has no camera reading attached.',
      tone: 'warn',
    };
  }
  return {
    title: kind === 'plate' ? 'Camera sent no plate image' : 'Camera sent no full-size image',
    detail: 'The capture arrived without this picture — check the camera picture upload settings.',
    tone: 'warn',
  };
}

function ImageTile({
  src,
  label,
  onRemove,
  empty,
}: {
  src?: string;
  label: string;
  onRemove?: () => void;
  /** Shown instead of the generic placeholder when there is no image. */
  empty?: { title: string; detail: string; tone: 'warn' | 'error' };
}) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;
  const problem = src && failed
    ? {
        title: 'Image file not found on server',
        detail: 'The capture recorded an image, but the file could not be loaded.',
        tone: 'error' as const,
      }
    : !src
      ? empty
      : undefined;

  return (
    <div className="flex flex-col gap-1.5">
    <div className="aspect-video rounded-lg overflow-hidden border border-gray-200 bg-gray-50 flex items-center justify-center relative group">
      {showImage ? (
        <>
          {/* Click opens the full-size picture in a new tab. */}
          <a href={src} target="_blank" rel="noreferrer" className="w-full h-full bg-slate-900/90" title="Open full size">
            <img
              src={src}
              alt={label}
              onError={() => setFailed(true)}
              className="w-full h-full object-contain"
            />
          </a>
          {onRemove && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
              className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:bg-black/80"
              title="Remove photo"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center justify-center gap-1.5 p-4 text-center select-none">
          <svg className={`w-10 h-10 ${problem?.tone === 'error' ? 'text-red-300' : problem ? 'text-amber-300' : 'text-slate-300'}`} fill="none" stroke="currentColor" strokeWidth="1.2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
          </svg>
          {problem ? (
            <>
              <span className={`text-[11px] font-semibold ${problem.tone === 'error' ? 'text-red-600' : 'text-amber-700'}`}>
                {problem.title}
              </span>
              <span className="text-[10px] text-slate-400 max-w-[16rem]">{problem.detail}</span>
            </>
          ) : (
            <span className="text-[10px] font-semibold text-slate-400">{label}</span>
          )}
        </div>
      )}
    </div>
    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{label}</span>
    </div>
  );
}

/** One line on the capturing camera, so a missing image can be attributed. */
function CameraStatus({ capture }: { capture: AnprCapture | null }) {
  const camera = capture?.camera;
  if (!capture || !camera) return null;
  const name = camera.camera_name || camera.code || 'ANPR camera';
  const lastSeen = camera.last_event_at || camera.last_seen_at;
  const inactive = camera.status === 'Inactive';
  const online = !inactive && camera.is_online;
  return (
    <div className="flex items-center gap-2 text-xs text-gray-500">
      <span className={`w-2 h-2 rounded-full ${online ? 'bg-green-500' : inactive ? 'bg-gray-400' : 'bg-red-500'}`} />
      <span className="font-semibold text-gray-700">{name}</span>
      <span>{inactive ? 'Disabled' : online ? 'Online' : 'Offline / not reachable'}</span>
      {lastSeen && <span className="text-gray-400">· last seen {formatDateTime(lastSeen)}</span>}
      {capture.capture_time && (
        <span className="text-gray-400">· captured {formatDateTime(capture.capture_time)}</span>
      )}
    </div>
  );
}

export const JobImagesSection: React.FC<JobImagesSectionProps> = ({
  jobId,
  anprCapture,
  images,
  onImagesChanged,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  const uploadImage = async (file: File, source: 'UPLOAD' | 'CAPTURE') => {
    setUploading(true);
    try {
      await jobService.uploadImage(jobId, file, source);
      toast.success('Photo added successfully');
      onImagesChanged();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to upload photo'));
    } finally {
      setUploading(false);
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void uploadImage(file, 'UPLOAD');
  };

  const handleCaptured = (file: File) => {
    setIsCameraOpen(false);
    void uploadImage(file, 'CAPTURE');
  };

  const handleRemove = async (imageId: string) => {
    try {
      await jobService.deleteImage(jobId, imageId);
      toast.success('Photo removed');
      onImagesChanged();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to remove photo'));
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-3.5 border-b border-gray-200 bg-[#F9FAFB] flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h3 className="text-sm font-semibold text-gray-900">Images</h3>
          <CameraStatus capture={anprCapture} />
        </div>
        <button
          type="button"
          onClick={() => setIsCameraOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 rounded-lg text-xs font-semibold transition-colors cursor-pointer shadow-sm"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <circle cx="12" cy="13" r="3" />
          </svg>
          Capture Image
        </button>
      </div>
      <div className="p-5 grid grid-cols-3 gap-4 max-w-6xl">
        <ImageTile
          key={`plate-${anprCapture?.image_url ?? ''}`}
          src={resolveAssetUrl(anprCapture?.image_url)}
          label="Number Plate (ANPR)"
          empty={emptyReason(anprCapture, 'plate')}
        />
        <ImageTile
          key={`scene-${anprCapture?.scene_image_url ?? ''}`}
          src={resolveAssetUrl(anprCapture?.scene_image_url)}
          label="Full Vehicle (ANPR)"
          empty={emptyReason(anprCapture, 'scene')}
        />

        {images.map((img) => (
          <ImageTile
            key={img.id}
            src={resolveAssetUrl(img.image_url)}
            label={img.source === 'CAPTURE' ? 'Captured Photo' : 'Uploaded Photo'}
            onRemove={() => void handleRemove(img.id)}
          />
        ))}

        <div
          onClick={() => !uploading && fileInputRef.current?.click()}
          className="aspect-video rounded-lg border-2 border-dashed border-gray-200 bg-gray-50 flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-gray-100 transition-colors"
        >
          {uploading ? (
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-slate-900" />
          ) : (
            <>
              <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <p className="text-[10px] text-gray-400 font-medium">Add Photo</p>
            </>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileSelected}
        />
      </div>

      {isCameraOpen && (
        <CameraCaptureModal
          title="Capture Photo"
          description="Use the device camera to take a job photo"
          onCapture={handleCaptured}
          onClose={() => setIsCameraOpen(false)}
        />
      )}
    </div>
  );
};

export default JobImagesSection;
