import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Link2, Trash2, Upload } from 'lucide-react';
import { btnSecondary, inputCls } from './PearUI';

interface SchoolLogoInputProps {
  value?: string;
  onChange: (nextLogoUrl: string) => void;
  onToast?: (msg: string, type?: 'ok' | 'err') => void;
  label?: string;
}

const MAX_RAW_BYTES = 4 * 1024 * 1024; // 4 MB raw upload limit
const MAX_DIMENSION = 420;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

function isSafeImageUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const SchoolLogoInput: React.FC<SchoolLogoInputProps> = ({
  value = '',
  onChange,
  onToast,
  label = 'Logotipo da escola (timbrado)',
}) => {
  const [mode, setMode] = useState<'upload' | 'link'>(
    value && !value.startsWith('data:image/') ? 'link' : 'upload'
  );
  const [processing, setProcessing] = useState(false);
  const [urlError, setUrlError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      const msg = 'Formato inválido. Envie uma imagem PNG, JPG ou WebP.';
      setUrlError(msg);
      onToast?.(msg, 'err');
      return;
    }
    if (file.size > MAX_RAW_BYTES) {
      const msg = 'A imagem deve ter no máximo 4 MB.';
      setUrlError(msg);
      onToast?.(msg, 'err');
      return;
    }

    setProcessing(true);
    setUrlError('');

    const reader = new FileReader();
    reader.onerror = () => {
      setProcessing(false);
      onToast?.('Não foi possível ler a imagem selecionada.', 'err');
    };
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => {
        setProcessing(false);
        onToast?.('Arquivo de imagem inválido ou corrompido.', 'err');
      };
      img.onload = () => {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setProcessing(false);
          onToast?.('Erro ao processar a imagem no navegador.', 'err');
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        // Preserve transparency for PNG when possible; fall back to WebP/JPEG if large
        let dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > 220000) {
          dataUrl = canvas.toDataURL('image/webp', 0.85);
        }
        if (dataUrl.length > 280000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        }

        setProcessing(false);
        onChange(dataUrl);
        onToast?.('Logotipo carregado com sucesso!');
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const handleLinkChange = (raw: string) => {
    const clean = raw.trim();
    if (!clean) {
      setUrlError('');
      onChange('');
      return;
    }
    if (!isSafeImageUrl(clean)) {
      setUrlError('Use um link válido começando com https:// ou http://.');
      return;
    }
    setUrlError('');
    onChange(clean);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</span>
        <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
          <button
            type="button"
            onClick={() => { setMode('upload'); setUrlError(''); }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors ${
              mode === 'upload'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Upload className="w-3 h-3" />
            Enviar foto
          </button>
          <button
            type="button"
            onClick={() => { setMode('link'); setUrlError(''); }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors ${
              mode === 'link'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Link2 className="w-3 h-3" />
            Colocar link
          </button>
        </div>
      </div>

      <div className="flex items-start gap-3">
        {/* Preview box */}
        <div className="w-16 h-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-white flex items-center justify-center overflow-hidden shrink-0">
          {value && isSafeImageUrl(value) ? (
            <img
              src={value}
              alt="Prévia do logotipo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain p-1"
            />
          ) : (
            <ImageIcon className="w-6 h-6 text-slate-300" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          {mode === 'upload' ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={processing}
                className={btnSecondary}
              >
                <Upload className="w-3.5 h-3.5" />
                {processing ? 'Processando...' : value ? 'Trocar imagem' : 'Escolher imagem'}
              </button>
              {value ? (
                <button
                  type="button"
                  onClick={() => onChange('')}
                  className="inline-flex items-center gap-1 px-2.5 py-2 text-xs text-red-600 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remover
                </button>
              ) : null}
              <p className="w-full text-[11px] text-slate-500">
                PNG, JPG ou WebP (máx. 4 MB). Redimensionada automaticamente para caber no papel timbrado e no PDF.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex gap-2">
                <input
                  type="url"
                  className={inputCls}
                  placeholder="https://suaescola.com.br/logo.png"
                  value={value.startsWith('data:image/') ? '' : value}
                  onChange={(e) => handleLinkChange(e.target.value)}
                />
                {value ? (
                  <button
                    type="button"
                    onClick={() => onChange('')}
                    className="px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    aria-label="Remover logotipo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ) : null}
              </div>
              <p className="text-[11px] text-slate-500">
                Cole o link direto da imagem (https://...). Você também pode alternar para &quot;Enviar foto&quot;.
              </p>
            </div>
          )}

          {urlError ? (
            <p className="text-[11px] font-medium text-red-600 dark:text-red-400">{urlError}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
};
