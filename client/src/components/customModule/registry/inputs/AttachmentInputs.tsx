import React, { useRef, useState } from 'react';
import { FileText, Image as ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { customModuleService } from '../../../../services/customModule.service';
import type { CustomFieldSchema, UploadedAttachmentRef } from '../../../../types/customModule';

interface AttachmentInputProps {
  projectId: number;
  submoduleId: number;
  field: CustomFieldSchema;
  value: unknown;
  onChange: (val: unknown) => void;
  accentColor: string;
  disabled?: boolean;
  imagesOnly?: boolean;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const AttachmentFieldInput: React.FC<AttachmentInputProps> = ({
  projectId,
  submoduleId,
  field,
  value,
  onChange,
  accentColor,
  disabled,
  imagesOnly = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const items: UploadedAttachmentRef[] = Array.isArray(value) ? value : [];
  const maxFiles = field.config?.maxFiles || 5;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    if (items.length + fileList.length > maxFiles) {
      setError(`Maximum ${maxFiles} file${maxFiles === 1 ? '' : 's'} allowed`);
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const encoded: Array<{ name: string; mimeType: string; base64: string }> = [];
      for (const file of Array.from(fileList)) {
        if (imagesOnly && !file.type.startsWith('image/')) {
          setError(`"${file.name}" is not a valid image file`);
          setUploading(false);
          return;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });
        encoded.push({
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64: dataUrl,
        });
      }

      const res = await customModuleService.uploadFiles(projectId, submoduleId, encoded);
      if (!res.success || !res.data) {
        setError(res.error || 'Upload failed');
      } else {
        onChange([...items, ...res.data]);
      }
    } catch (err: any) {
      setError(err?.message || 'Upload failed');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2.5">
      <input
        ref={inputRef}
        type="file"
        multiple={maxFiles > 1}
        accept={imagesOnly ? 'image/*' : undefined}
        className="hidden"
        disabled={disabled || uploading}
        onChange={(e) => handleFiles(e.target.files)}
      />

      <button
        type="button"
        disabled={disabled || uploading}
        onClick={() => inputRef.current?.click()}
        className="w-full px-4 py-3.5 rounded-xl border border-dashed border-[#27272A] hover:border-zinc-500 bg-[#111216] transition-colors flex items-center justify-center gap-2.5 text-xs text-zinc-300 cursor-pointer disabled:opacity-50"
      >
        {uploading ? (
          <>
            <Loader2 size={15} className="animate-spin" style={{ color: accentColor }} />
            <span>Uploading...</span>
          </>
        ) : (
          <>
            {imagesOnly ? (
              <ImageIcon size={15} style={{ color: accentColor }} />
            ) : (
              <Upload size={15} style={{ color: accentColor }} />
            )}
            <span>
              {imagesOnly ? 'Click to upload image(s)' : 'Click to upload file(s)'} (max {maxFiles}, 5 MB each)
            </span>
          </>
        )}
      </button>

      {error && <p className="text-[11px] text-red-400">{error}</p>}

      {items.length > 0 && (
        <div className={imagesOnly ? 'grid grid-cols-2 sm:grid-cols-3 gap-2' : 'space-y-1.5'}>
          {items.map((att) =>
            imagesOnly || att.isImage ? (
              <div
                key={att.id}
                className="group relative rounded-lg overflow-hidden border border-[#27272A] bg-[#0D0E12]"
              >
                <img
                  src={att.url}
                  alt={att.name}
                  className="w-full h-24 object-cover"
                />
                <div className="px-2 py-1 flex items-center justify-between gap-1 text-[10px] text-zinc-300 bg-[#12141B]/95">
                  <span className="truncate">{att.name}</span>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => onChange(items.filter((i) => i.id !== att.id))}
                      className="text-zinc-500 hover:text-red-400 cursor-pointer shrink-0"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div
                key={att.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#27272A] bg-[#0D0E12] text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText size={14} style={{ color: accentColor }} className="shrink-0" />
                  <span className="text-zinc-200 truncate">{att.name}</span>
                  <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                    {formatBytes(att.sizeBytes)}
                  </span>
                </div>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => onChange(items.filter((i) => i.id !== att.id))}
                    className="text-zinc-500 hover:text-red-400 cursor-pointer shrink-0"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};
