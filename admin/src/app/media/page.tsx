"use client";
import React, { useEffect, useState } from 'react';
import {
  Upload,
  Copy,
  Check,
  Cloud,
  ExternalLink,
  RefreshCw,
  FolderOpen,
  Trash2,
  Search,
  ZoomIn,
  X,
} from 'lucide-react';
import {
  deleteMediaAsset,
  listMediaAssets,
  uploadMediaFile,
  STORAGE_PUBLIC_URL,
} from '@/lib/apis';

export default function AdminMediaPage() {
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [previewAsset, setPreviewAsset] = useState<{ key: string; url: string; size: number } | null>(null);

  const fetchAssets = async () => {
    setErrorMsg(null);
    try {
      const res = await listMediaAssets();
      if (res.success && res.data) {
        setAssets(res.data);
      } else {
        setErrorMsg(res.message || 'Failed to load media assets.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error loading media assets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    setErrorMsg(null);
    setUploading(true);
    let uploaded = 0;
    try {
      for (const file of files) {
        const res = await uploadMediaFile(file);
        if (res.success) {
          uploaded += 1;
        } else {
          setErrorMsg(res.message || `Failed uploading ${file.name}`);
        }
      }
      if (uploaded > 0) {
        setStatusMsg(`Uploaded ${uploaded} ${uploaded === 1 ? 'asset' : 'assets'} to Cloudflare R2.`);
        setTimeout(() => setStatusMsg(null), 3500);
        fetchAssets();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error uploading file');
    } finally {
      e.target.value = '';
      setUploading(false);
    }
  };

  const handleDelete = async (key: string) => {
    setErrorMsg(null);
    const res = await deleteMediaAsset(key);
    setConfirmDeleteKey(null);
    if (res.success) {
      setAssets((prev) => prev.filter((item) => item.key !== key));
      if (previewAsset?.key === key) setPreviewAsset(null);
      setStatusMsg(`Deleted ${key} from R2.`);
      setTimeout(() => setStatusMsg(null), 3000);
    } else {
      setErrorMsg(res.message || 'Failed to delete media asset');
    }
  };

  const filteredAssets = assets.filter((item) => {
    if (!search.trim()) return true;
    return String(item.key || '').toLowerCase().includes(search.trim().toLowerCase());
  });

  const copyToClipboard = (url: string, key: string) => {
    navigator.clipboard.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const formatFileSize = (bytes: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-800/80 pb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-serif text-white tracking-wide">
            Cloudflare R2 Media Vault
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Global Cloudflare R2 edge distribution for product imagery, lookbooks, and collections.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={fetchAssets}
            className="p-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl"
            title="Refresh assets"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <label className="cursor-pointer flex items-center space-x-2 px-4 py-2.5 bg-[#4e342e] hover:bg-[#5d3f37] text-white text-xs font-semibold rounded-xl shadow-lg transition-all border border-[#8d6e63]/40">
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Uploading...' : 'Upload Assets'}</span>
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/avif"
              disabled={uploading}
              onChange={handleUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 bg-emerald-950/40 border border-emerald-700/60 rounded-xl text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-200 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={fetchAssets} className="underline text-amber-300 ml-4">Retry</button>
        </div>
      )}

      <div className="bg-[#11141e] border border-gray-800/80 rounded-2xl p-5">
        <div className="flex items-center space-x-2 text-amber-400 text-xs font-bold uppercase tracking-wider mb-3">
          <Cloud className="w-4 h-4" />
          <span>Active Storage Destination (Cloudflare R2)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
          <div className="bg-[#0b0d13] p-3 rounded-xl border border-gray-800">
            <span className="text-gray-500 text-[10px] uppercase block">Storage Edge</span>
            <span className="text-white font-bold">Cloudflare R2 (Configured in Env)</span>
          </div>
          <div className="bg-[#0b0d13] p-3 rounded-xl border border-gray-800">
            <span className="text-gray-500 text-[10px] uppercase block">Public Base URL</span>
            <span className="text-emerald-400 truncate block">{STORAGE_PUBLIC_URL || 'Dynamic Origin'}</span>
          </div>
        </div>
      </div>

      <div className="bg-[#11141e] border border-gray-800/80 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
            Media Assets Repository ({filteredAssets.length}{search ? ` / ${assets.length}` : ''})
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter assets by key..."
              className="w-full pl-9 pr-3 py-1.5 bg-[#0b0d13] border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#8d6e63]"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-gray-500 text-xs">
            Connecting to object storage...
          </div>
        ) : filteredAssets.length === 0 ? (
          <div className="py-16 text-center text-gray-500 text-xs flex flex-col items-center justify-center space-y-2">
            <FolderOpen className="w-8 h-8 text-gray-600" />
            <p>{search ? 'No matching media assets.' : 'No media files uploaded yet. Click "Upload Assets" above to upload product imagery.'}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {filteredAssets.map((item) => {
              const isCopied = copiedKey === item.key;

              return (
                <div
                  key={item.key}
                  className="bg-[#0b0d13] border border-gray-800 hover:border-amber-500/40 rounded-xl overflow-hidden group transition-all flex flex-col justify-between"
                >
                  <div className="h-36 bg-gray-900 relative overflow-hidden flex items-center justify-center">
                    <img
                      src={item.url}
                      alt={item.key}
                      onClick={() => setPreviewAsset(item)}
                      className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/80 to-transparent opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewAsset(item)}
                        className="p-1.5 bg-gray-900/90 text-white rounded-lg hover:bg-black transition-colors"
                        title="Preview Asset"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 bg-gray-900/90 text-white rounded-lg hover:bg-black transition-colors"
                        title="Open in New Tab"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      {confirmDeleteKey === item.key ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(item.key)}
                          className="px-2 py-1 bg-red-600 text-white rounded-lg text-[10px] font-semibold"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(item.key)}
                          className="p-1.5 bg-red-600/90 text-white rounded-lg hover:bg-red-500 transition-colors"
                          title="Delete Asset"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-2.5 space-y-1.5 text-[11px]">
                    <p className="font-medium text-gray-200 truncate font-mono text-[10px]" title={item.key}>
                      {item.key}
                    </p>
                    <p className="text-gray-500 text-[10px]">{formatFileSize(item.size)}</p>

                    <button
                      type="button"
                      onClick={() => copyToClipboard(item.url, item.key)}
                      className="w-full mt-1 flex items-center justify-center space-x-1 py-1 px-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 text-[10px] transition-colors"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400 font-medium">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {previewAsset && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewAsset(null)}
        >
          <div
            className="bg-[#11141e] border border-gray-800 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-gray-800 flex items-center justify-between text-xs">
              <span className="font-mono text-gray-300 truncate">{previewAsset.key} ({formatFileSize(previewAsset.size)})</span>
              <button type="button" onClick={() => setPreviewAsset(null)} className="text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center p-4 max-h-[70vh]">
              <img src={previewAsset.url} alt={previewAsset.key} className="max-h-[64vh] w-auto object-contain rounded-lg" />
            </div>
            <div className="p-3 border-t border-gray-800 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => copyToClipboard(previewAsset.url, previewAsset.key)}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-lg inline-flex items-center space-x-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedKey === previewAsset.key ? 'Copied URL' : 'Copy Asset URL'}</span>
              </button>
              <a
                href={previewAsset.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 bg-[#4e342e] text-white rounded-lg inline-flex items-center space-x-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Original</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
