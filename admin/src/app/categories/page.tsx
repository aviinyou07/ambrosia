"use client";
import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, FolderTree, X, Upload } from 'lucide-react';
import {
  getAdminCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  uploadMediaFile,
  resolveAssetUrl,
} from '@/lib/apis';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    description: '',
    image_url: '',
    display_order: 1,
    subcategories: [] as Array<{ title: string; itemsText: string }>,
  });

  const fetchCategories = async () => {
    setErrorMsg(null);
    try {
      const res = await getAdminCategories();
      if (res.success && res.data) {
        setCategories(res.data);
      } else {
        setErrorMsg(res.message || 'Failed to load categories.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error loading categories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const openCreateModal = () => {
    setEditingCategory(null);
    setFormData({
      name: '',
      slug: '',
      description: '',
      image_url: '',
      display_order: categories.length + 1,
      subcategories: [],
    });
    setIsModalOpen(true);
  };

  const openEditModal = (cat: any) => {
    setEditingCategory(cat);
    setFormData({
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      image_url: cat.image_url || '',
      display_order: cat.display_order || 1,
      subcategories: Array.isArray(cat.subcategories)
        ? cat.subcategories.map((g: any) => ({
            title: String(g?.title || ''),
            itemsText: Array.isArray(g?.items) ? g.items.map(String).join(', ') : '',
          }))
        : [],
    });
    setIsModalOpen(true);
  };

  const handleNameChange = (name: string) => {
    if (editingCategory) {
      setFormData((prev) => ({ ...prev, name }));
      return;
    }
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    setFormData((prev) => ({ ...prev, name, slug }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const res = await uploadMediaFile(file);
      if (res.success && res.data?.url) {
        setFormData((prev) => ({ ...prev, image_url: res.data!.url }));
      } else {
        alert(res.message || 'Image upload failed');
      }
    } catch (err: any) {
      alert(err.message || 'Upload error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      name: formData.name,
      slug: formData.slug,
      description: formData.description,
      image_url: formData.image_url,
      display_order: formData.display_order,
      subcategories: formData.subcategories
        .map((g) => ({
          title: g.title.trim(),
          items: g.itemsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }))
        .filter((g) => g.title && g.items.length > 0),
    };

    try {
      const res = editingCategory
        ? await updateCategory(editingCategory.id, payload)
        : await createCategory(payload);

      if (res.success) {
        setIsModalOpen(false);
        fetchCategories();
      } else {
        alert(res.message || 'Failed to save category');
      }
    } catch (err: any) {
      alert(err.message || 'Server error occurred');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete category "${name}"?`)) return;

    const res = await deleteCategory(id);
    if (res.success) {
      setCategories((prev) => prev.filter((c) => c.id !== id));
    } else {
      alert(res.message || 'Failed to delete category');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-800/80 pb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-serif text-white tracking-wide">
            Category Taxonomy &amp; Curation
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Organize collections, navigation headers, and mega menu hierarchy for Ambrosia Vastra.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center space-x-2 px-4 py-2.5 bg-[#4e342e] hover:bg-[#5d3f37] text-white text-xs font-semibold rounded-xl shadow-lg transition-all border border-[#8d6e63]/40"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Category</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-200 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={fetchCategories} className="underline text-amber-300 ml-4">Retry</button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-3 py-12 text-center text-gray-500">
            Loading taxonomy tree...
          </div>
        ) : (
          categories.map((c) => {
            const imgSrc = resolveAssetUrl(c.image_url);
            return (
              <div
                key={c.id}
                className="bg-[#11141e] border border-gray-800/80 rounded-2xl p-5 flex flex-col justify-between hover:border-gray-700 transition-colors shadow-lg"
              >
                <div>
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-12 h-14 rounded-lg bg-gray-800 overflow-hidden shrink-0 border border-gray-700/60 relative">
                      {imgSrc ? (
                        <img src={imgSrc} alt={c.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-600">
                          <FolderTree className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-gray-800 text-gray-300 font-mono">
                      Order #{c.display_order}
                    </span>
                  </div>

                  <h3 className="font-serif text-base font-medium text-white">{c.name}</h3>
                  <p className="text-[11px] font-mono text-amber-400 mt-0.5">/collections/{c.slug}</p>
                  <p className="text-xs text-gray-400 mt-2 line-clamp-2">
                    {c.description || 'No description provided.'}
                  </p>
                  {Array.isArray(c.subcategories) && c.subcategories.length > 0 && (
                    <p className="text-[11px] text-emerald-400/90 mt-2">
                      {c.subcategories.length} mega menu column{c.subcategories.length > 1 ? 's' : ''}
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-gray-800/80 mt-4 flex items-center justify-between text-xs">
                  <span className="text-gray-400">
                    <strong className="text-white">{c.product_count || 0}</strong> products
                  </span>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => openEditModal(c)}
                      className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-gray-800 rounded-lg transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(c.id, c.name)}
                      className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-950/20 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#11141e] border border-gray-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-gray-800 flex items-center justify-between shrink-0">
              <h3 className="text-base font-serif font-bold text-white">
                {editingCategory ? 'Edit Category' : 'Create New Category'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs overflow-y-auto">
              <div>
                <label className="block text-gray-400 mb-1 font-medium">Category Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Sharara Sets"
                  className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none focus:border-[#8d6e63]"
                />
              </div>

              <div>
                <label className="block text-gray-400 mb-1 font-medium">Slug URL *</label>
                <input
                  type="text"
                  required
                  value={formData.slug}
                  onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value }))}
                  placeholder="sharara-sets"
                  className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-amber-400 font-mono focus:outline-none focus:border-[#8d6e63]"
                />
              </div>

              <div>
                <label className="block text-gray-400 mb-1 font-medium">Display Order</label>
                <input
                  type="number"
                  value={formData.display_order}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, display_order: parseInt(e.target.value) || 1 }))
                  }
                  className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-gray-400 mb-1 font-medium">Description</label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Artisanal description for SEO & collection header..."
                  className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-gray-400 mb-1 font-medium">Image URL</label>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={formData.image_url}
                    onChange={(e) => setFormData((prev) => ({ ...prev, image_url: e.target.value }))}
                    placeholder="https://... (upload to R2)"
                    className="flex-1 px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                  />
                  <label className="cursor-pointer px-3 py-2 bg-[#4e342e] hover:bg-[#5d3f37] text-white rounded-xl flex items-center space-x-1.5 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImage ? '...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/avif"
                      disabled={uploadingImage}
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-gray-300 font-medium">
                    Mega Menu Columns (Dropdown Filter Links)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        subcategories: [...prev.subcategories, { title: '', itemsText: '' }],
                      }))
                    }
                    className="px-2.5 py-1 bg-gray-800 hover:bg-gray-700 text-amber-300 rounded-lg text-[11px]"
                  >
                    + Add Column
                  </button>
                </div>
                {formData.subcategories.length === 0 ? (
                  <p className="text-[11px] text-gray-500">
                    Optional hover mega-menu columns (e.g. BY FABRIC: Cotton, Silk, Chanderi).
                  </p>
                ) : (
                  <div className="space-y-3">
                    {formData.subcategories.map((group, idx) => (
                      <div key={idx} className="p-3 bg-[#0b0d13] border border-gray-800 rounded-xl space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={group.title}
                            onChange={(e) =>
                              setFormData((prev) => ({
                                ...prev,
                                subcategories: prev.subcategories.map((g, i) =>
                                  i === idx ? { ...g, title: e.target.value } : g
                                ),
                              }))
                            }
                            placeholder="Column Heading (e.g. BY FABRIC)"
                            className="flex-1 px-3 py-1.5 bg-[#11141e] border border-gray-800 rounded-lg text-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                subcategories: prev.subcategories.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1.5 text-gray-400 hover:text-red-400 rounded-lg"
                            title="Remove column"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={group.itemsText}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              subcategories: prev.subcategories.map((g, i) =>
                                i === idx ? { ...g, itemsText: e.target.value } : g
                              ),
                            }))
                          }
                          placeholder="Comma-separated items (e.g. Cotton, Silk, Organza)"
                          className="w-full px-3 py-1.5 bg-[#11141e] border border-gray-800 rounded-lg text-gray-200"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#4e342e] hover:bg-[#5d3f37] text-white font-semibold rounded-xl shadow-md border border-[#8d6e63]/40"
                >
                  {submitting ? 'Saving...' : editingCategory ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
