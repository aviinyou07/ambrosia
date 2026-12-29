"use client";
import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Image as ImageIcon,
  X,
  Upload,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  getAdminProducts,
  getAdminProductBySlug,
  getAdminCategories,
  createProduct,
  updateProduct,
  deleteProduct,
  bulkUpdateProducts,
  listMediaAssets,
  uploadMediaFile,
  resolveAssetUrl,
} from '@/lib/apis';

const PAGE_SIZE = 50;

export default function AdminProductsPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [includeInactive, setIncludeInactive] = useState(true);
  const [page, setPage] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [vaultAssets, setVaultAssets] = useState<Array<{ key: string; url: string }>>([]);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    category_id: '',
    price: '',
    original_price: '',
    discount_percentage: 0,
    tag: '',
    description: '',
    material_and_care: '',
    shipping_and_returns: '',
    fabric: '',
    style: '',
    color: '',
    placements: [] as string[],
    is_featured: false,
    is_active: true,
    images: [] as string[],
    sizes: [
      { size: 'S', stock: 10, sku: '' },
      { size: 'M', stock: 15, sku: '' },
      { size: 'L', stock: 10, sku: '' },
      { size: 'XL', stock: 5, sku: '' },
    ] as Array<{ size: string; stock: number; sku?: string }>,
  });

  const fetchData = async (pageIndex = page) => {
    setErrorMsg(null);
    try {
      const [prodRes, catRes] = await Promise.all([
        getAdminProducts({
          category: selectedCategory,
          search,
          includeInactive,
          limit: PAGE_SIZE,
          offset: pageIndex * PAGE_SIZE,
        }),
        getAdminCategories(),
      ]);

      if (prodRes.success && prodRes.data) {
        setProducts(prodRes.data);
        setSelectedIds([]);
      } else {
        setErrorMsg(prodRes.message || 'Failed to load products.');
      }
      if (catRes.success && catRes.data) {
        setCategories(catRes.data);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error loading products.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(0);
    fetchData(0);
  }, [selectedCategory, includeInactive]);

  const loadVaultQuick = async () => {
    if (vaultAssets.length > 0) return;
    const res = await listMediaAssets();
    if (res.success && Array.isArray(res.data)) {
      setVaultAssets(res.data.slice(0, 60));
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    fetchData(0);
  };

  const openCreateModal = () => {
    setErrorMsg(null);
    loadVaultQuick();
    setEditingProduct(null);
    setFormData({
      title: '',
      slug: '',
      category_id: categories[0]?.id || '',
      price: '',
      original_price: '',
      discount_percentage: 0,
      tag: '',
      description: '',
      material_and_care: '',
      shipping_and_returns: '',
      fabric: '',
      style: '',
      color: '',
      placements: [],
      is_featured: false,
      is_active: true,
      images: [],
      sizes: [
        { size: 'S', stock: 10, sku: '' },
        { size: 'M', stock: 15, sku: '' },
        { size: 'L', stock: 10, sku: '' },
        { size: 'XL', stock: 5, sku: '' },
      ],
    });
    setIsModalOpen(true);
  };

  const openEditModal = async (prod: any) => {
    setErrorMsg(null);
    loadVaultQuick();
    setEditingProduct(prod);
    const initialSizes =
      Array.isArray(prod.variants) && prod.variants.length > 0
        ? prod.variants.map((v: any) => ({ size: v.size, stock: Number(v.stock) || 0, sku: v.sku || '' }))
        : [{ size: 'M', stock: 10, sku: '' }];

    setFormData({
      title: prod.title,
      slug: prod.slug,
      category_id: prod.category_id || '',
      price: String(prod.price),
      original_price: prod.original_price ? String(prod.original_price) : '',
      discount_percentage: prod.discount_percentage || 0,
      tag: prod.tag || '',
      description: prod.description || '',
      material_and_care: prod.material_and_care || '',
      shipping_and_returns: prod.shipping_and_returns || '',
      fabric: prod.fabric || '',
      style: prod.style || '',
      color: prod.color || '',
      placements: Array.isArray(prod.placements)
        ? prod.placements
        : prod.is_featured
          ? ['featured_grid']
          : [],
      is_featured: Boolean(prod.is_featured),
      is_active: prod.is_active !== false,
      images: Array.isArray(prod.images) ? prod.images : [],
      sizes: initialSizes,
    });
    setIsModalOpen(true);

    // Refresh full detail (with exact variant stocks)
    const detailRes = await getAdminProductBySlug(prod.slug);
    if (detailRes.success && detailRes.data) {
      const full = detailRes.data;
      setFormData((prev) => ({
        ...prev,
        placements: Array.isArray(full.placements)
          ? full.placements
          : full.is_featured
            ? ['featured_grid']
            : prev.placements,
        images: Array.isArray(full.images) ? full.images : prev.images,
        sizes:
          Array.isArray(full.variants) && full.variants.length > 0
            ? full.variants.map((v: any) => ({ size: v.size, stock: Number(v.stock) || 0, sku: v.sku || '' }))
            : prev.sizes,
      }));
    }
  };

  const handleTitleChange = (title: string) => {
    if (editingProduct) {
      setFormData((prev) => ({ ...prev, title }));
      return;
    }
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    setFormData((prev) => ({ ...prev, title, slug }));
  };

  const handlePriceChange = (priceStr: string, origPriceStr: string) => {
    const p = parseFloat(priceStr) || 0;
    const orig = parseFloat(origPriceStr) || 0;
    let disc = 0;
    if (orig > p && orig > 0) {
      disc = Math.round(((orig - p) / orig) * 100);
    }
    setFormData((prev) => ({
      ...prev,
      price: priceStr,
      original_price: origPriceStr,
      discount_percentage: disc,
    }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const res = await uploadMediaFile(file);
      if (res.success && res.data?.url) {
        setFormData((prev) => ({
          ...prev,
          images: [res.data!.url, ...prev.images],
        }));
      } else {
        setErrorMsg(res.message || 'Image upload failed');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error uploading file');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveImage = (indexToRemove: number) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== indexToRemove),
    }));
  };

  const handleSizeChange = (idx: number, field: 'size' | 'stock' | 'sku', value: string) => {
    setFormData((prev) => {
      const next = [...prev.sizes];
      next[idx] = {
        ...next[idx],
        [field]: field === 'stock' ? Math.max(0, parseInt(value, 10) || 0) : value,
      };
      return { ...prev, sizes: next };
    });
  };

  const handleAddSizeRow = () => {
    setFormData((prev) => ({
      ...prev,
      sizes: [...prev.sizes, { size: '', stock: 10, sku: '' }],
    }));
  };

  const handleRemoveSizeRow = (idx: number) => {
    setFormData((prev) => ({
      ...prev,
      sizes: prev.sizes.filter((_, i) => i !== idx),
    }));
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      title: formData.title,
      slug: formData.slug,
      category_id: formData.category_id || null,
      price: parseFloat(formData.price),
      original_price: formData.original_price ? parseFloat(formData.original_price) : null,
      discount_percentage: formData.discount_percentage,
      tag: formData.tag,
      description: formData.description,
      material_and_care: formData.material_and_care,
      shipping_and_returns: formData.shipping_and_returns,
      fabric: formData.fabric,
      style: formData.style,
      color: formData.color,
      placements: formData.placements,
      is_featured: formData.placements.includes('featured_grid'),
      is_active: formData.is_active,
      images: formData.images,
      sizes: formData.sizes.filter((s) => s.size.trim() !== ''),
    };

    try {
      const res = editingProduct
        ? await updateProduct(editingProduct.id, payload)
        : await createProduct(payload);

      if (res.success) {
        setIsModalOpen(false);
        setStatusMsg(`Saved "${payload.title}" cleanly.`);
        setTimeout(() => setStatusMsg(null), 3500);
        fetchData(page);
      } else {
        setErrorMsg(res.message || 'Failed to save product');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Server error occurred');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    const res = await deleteProduct(id);
    setConfirmDeleteId(null);
    if (res.success) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      setStatusMsg(`Archived/deleted "${title}".`);
      setTimeout(() => setStatusMsg(null), 3000);
    } else {
      setErrorMsg(res.message || 'Failed to delete product');
    }
  };

  const handleBulkAction = async (action: 'activate' | 'deactivate' | 'delete') => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setErrorMsg(null);
    try {
      const res = await bulkUpdateProducts(selectedIds, action);
      if (res.success) {
        setStatusMsg(`Bulk action "${action}" applied to ${res.data?.updatedCount ?? selectedIds.length} products.`);
        setTimeout(() => setStatusMsg(null), 3500);
        fetchData(page);
      } else {
        setErrorMsg(res.message || 'Bulk action failed.');
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === products.length && products.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(products.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-800/80 pb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-serif text-white tracking-wide">
            Product Catalog Management
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Create, curate, and configure luxury ethnic silhouettes, variant sizing, and S3 media.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center space-x-2 px-4 py-2.5 bg-[#4e342e] hover:bg-[#5d3f37] text-white text-xs font-semibold rounded-xl shadow-lg transition-all border border-[#8d6e63]/40"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Product</span>
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 bg-emerald-950/40 border border-emerald-700/60 rounded-xl text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-200 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => fetchData(page)} className="underline text-amber-300 ml-4">Retry</button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, fabric, or style..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#11141e] border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#8d6e63]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs rounded-xl"
          >
            Search
          </button>
        </form>

        <div className="sm:w-56">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full py-2.5 px-3 bg-[#11141e] border border-gray-800 rounded-xl text-xs text-gray-300 focus:outline-none focus:border-[#8d6e63]"
          >
            <option value="">All Categories ({products.length})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center space-x-2 text-xs text-gray-300 px-3 py-2 bg-[#11141e] border border-gray-800 rounded-xl cursor-pointer">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
            className="accent-[#8d6e63]"
          />
          <span>Show Inactive</span>
        </label>
      </div>

      {selectedIds.length > 0 && (
        <div className="bg-[#11141e] border border-[#8d6e63]/40 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-amber-300 font-medium">{selectedIds.length} products selected</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkAction('activate')}
              className="px-3 py-1.5 bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-800/60 rounded-lg"
            >
              Activate Selected
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkAction('deactivate')}
              className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-lg"
            >
              Hide Selected
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkAction('delete')}
              className="px-3 py-1.5 bg-red-950/70 hover:bg-red-900/70 text-red-300 border border-red-800/60 rounded-lg"
            >
              Delete / Archive Selected
            </button>
          </div>
        </div>
      )}

      <div className="bg-[#11141e] border border-gray-800/80 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800/80 text-gray-400 uppercase tracking-wider text-[10px] bg-[#0d0f17]">
                <th className="py-3.5 px-3 w-10">
                  <input
                    type="checkbox"
                    checked={products.length > 0 && selectedIds.length === products.length}
                    onChange={toggleSelectAll}
                    aria-label="Select all products on page"
                    className="accent-[#8d6e63]"
                  />
                </th>
                <th className="py-3.5 px-4 font-semibold">Product</th>
                <th className="py-3.5 px-4 font-semibold">Category</th>
                <th className="py-3.5 px-4 font-semibold">Price</th>
                <th className="py-3.5 px-4 font-semibold">Status &amp; Badge</th>
                <th className="py-3.5 px-4 font-semibold">Sizes / Stock</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/40">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    Loading product inventory...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    No products matching search criteria.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const mainImage = Array.isArray(p.images) && p.images[0] ? resolveAssetUrl(p.images[0]) : null;

                  return (
                    <tr key={p.id} className="hover:bg-gray-800/20 transition-colors">
                      <td className="py-3.5 px-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(p.id)}
                          onChange={() => toggleSelectOne(p.id)}
                          aria-label={`Select ${p.title}`}
                          className="accent-[#8d6e63]"
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-12 h-14 rounded-lg bg-gray-800 overflow-hidden shrink-0 border border-gray-700/60 relative">
                            {mainImage ? (
                              <img src={mainImage} alt={p.title} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-gray-600">
                                <ImageIcon className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 max-w-xs">
                            <p className="font-medium text-gray-200 truncate">{p.title}</p>
                            <p className="text-[10px] text-gray-500 font-mono mt-0.5">{p.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-gray-300 font-medium">
                        {p.category_name || 'Unassigned'}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-white">₹{parseFloat(p.price).toLocaleString('en-IN')}</p>
                        {p.original_price && (
                          <p className="text-[10px] text-gray-500 line-through">
                            ₹{parseFloat(p.original_price).toLocaleString('en-IN')}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 space-y-1">
                        <div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] border ${
                            p.is_active !== false
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : 'bg-gray-800 text-gray-400 border-gray-700'
                          }`}>
                            {p.is_active !== false ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {(Array.isArray(p.placements) ? p.placements : p.is_featured ? ['featured_grid'] : []).includes('featured_grid') && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-500/10 text-blue-300 border border-blue-500/30">
                              Home Grid
                            </span>
                          )}
                          {(Array.isArray(p.placements) ? p.placements : []).includes('highlights') && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-purple-500/10 text-purple-300 border border-purple-500/30">
                              Highlights
                            </span>
                          )}
                          {p.tag && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/30">
                              {p.tag}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-gray-300 font-semibold">{p.total_stock || 0} in stock</p>
                        <p className="text-[10px] text-gray-500">
                          {Array.isArray(p.sizes) && p.sizes.length > 0 ? p.sizes.join(', ') : 'No variants'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => openEditModal(p)}
                            className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-gray-800 rounded-lg transition-colors"
                            title="Edit Product"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === p.id ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(p.id, p.title)}
                              className="px-2 py-1 bg-red-600 text-white rounded text-[10px] font-semibold"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              onClick={() => setConfirmDeleteId(p.id)}
                              className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-950/20 rounded-lg transition-colors"
                              title="Delete Product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-gray-800/80 flex items-center justify-between text-xs text-gray-400 bg-[#0d0f17]">
          <span>Page {page + 1}</span>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => {
                const next = page - 1;
                setPage(next);
                fetchData(next);
              }}
              className="px-2.5 py-1 bg-gray-800 rounded-lg disabled:opacity-40 inline-flex items-center space-x-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={products.length < PAGE_SIZE}
              onClick={() => {
                const next = page + 1;
                setPage(next);
                fetchData(next);
              }}
              className="px-2.5 py-1 bg-gray-800 rounded-lg disabled:opacity-40 inline-flex items-center space-x-1"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#11141e] border border-gray-800 rounded-2xl w-full max-w-3xl my-8 shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-gray-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-serif font-bold text-white">
                  {editingProduct ? 'Edit Catalog Item' : 'New Luxury Silhouette'}
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Configure pricing, variants, fabric specifications, and S3 media.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Product Title *</label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. Royal Banarasi Silk Saree"
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none focus:border-[#8d6e63]"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Slug URL</label>
                  <input
                    type="text"
                    required
                    value={formData.slug}
                    onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value }))}
                    placeholder="royal-banarasi-silk-saree"
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-amber-400 font-mono focus:outline-none focus:border-[#8d6e63]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Category</label>
                  <select
                    value={formData.category_id}
                    onChange={(e) => setFormData((prev) => ({ ...prev, category_id: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none focus:border-[#8d6e63]"
                  >
                    <option value="">Unassigned</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Marketing Tag / Badge</label>
                  <select
                    value={formData.tag}
                    onChange={(e) => setFormData((prev) => ({ ...prev, tag: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none focus:border-[#8d6e63]"
                  >
                    <option value="">None</option>
                    <option value="New arrival">New arrival</option>
                    <option value="Bestseller">Bestseller</option>
                    <option value="Trending">Trending</option>
                    <option value="Sale">Sale</option>
                  </select>
                </div>
              </div>

              <div className="bg-[#0b0d13] p-4 rounded-xl border border-gray-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-gray-200">Where Should This Product Appear?</h4>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData((prev) => ({ ...prev, is_active: e.target.checked }))}
                      className="accent-[#8d6e63]"
                    />
                    <span className="text-emerald-300 font-medium">Visible on Storefront</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <label className="flex items-start space-x-2.5 p-3 rounded-lg bg-[#11141e] border border-gray-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.placements.includes('featured_grid')}
                      onChange={(e) =>
                        setFormData((prev) => {
                          const next = e.target.checked
                            ? Array.from(new Set([...prev.placements, 'featured_grid']))
                            : prev.placements.filter((x) => x !== 'featured_grid');
                          return { ...prev, placements: next, is_featured: next.includes('featured_grid') };
                        })
                      }
                      className="accent-[#8d6e63] mt-0.5"
                    />
                    <div>
                      <span className="text-gray-200 font-medium block">Homepage: Featured Collection Grid</span>
                      <span className="text-[10px] text-gray-500">Shown in the 4-card Featured Collection section</span>
                    </div>
                  </label>
                  <label className="flex items-start space-x-2.5 p-3 rounded-lg bg-[#11141e] border border-gray-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.placements.includes('highlights')}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          placements: e.target.checked
                            ? Array.from(new Set([...prev.placements, 'highlights']))
                            : prev.placements.filter((x) => x !== 'highlights'),
                        }))
                      }
                      className="accent-[#8d6e63] mt-0.5"
                    />
                    <div>
                      <span className="text-gray-200 font-medium block">Homepage: Curated Highlights</span>
                      <span className="text-[10px] text-gray-500">Shown in the bottom quick-add horizontal carousel</span>
                    </div>
                  </label>
                </div>
                <p className="text-[10px] text-gray-500">
                  Automatic placements: Category puts this item on its collection page; Tag (&ldquo;New arrival&rdquo;, &ldquo;Bestseller&rdquo;, &ldquo;Sale&rdquo;) routes it to header tabs; Selling Price matches &ldquo;Shop By Price&rdquo; filters.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#0b0d13] p-4 rounded-xl border border-gray-800">
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Selling Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.price}
                    onChange={(e) => handlePriceChange(e.target.value, formData.original_price)}
                    placeholder="2699"
                    className="w-full px-3 py-2 bg-[#11141e] border border-gray-700 rounded-xl text-white font-bold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Original MRP (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.original_price}
                    onChange={(e) => handlePriceChange(formData.price, e.target.value)}
                    placeholder="4499"
                    className="w-full px-3 py-2 bg-[#11141e] border border-gray-700 rounded-xl text-gray-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Calculated Discount</label>
                  <div className="px-3 py-2 bg-[#11141e] border border-gray-700 rounded-xl text-amber-400 font-bold">
                    {formData.discount_percentage}% OFF
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Fabric</label>
                  <input
                    type="text"
                    value={formData.fabric}
                    onChange={(e) => setFormData((prev) => ({ ...prev, fabric: e.target.value }))}
                    placeholder="Pure Organza Silk"
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Style</label>
                  <input
                    type="text"
                    value={formData.style}
                    onChange={(e) => setFormData((prev) => ({ ...prev, style: e.target.value }))}
                    placeholder="Anarkali / Straight"
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Color</label>
                  <input
                    type="text"
                    value={formData.color}
                    onChange={(e) => setFormData((prev) => ({ ...prev, color: e.target.value }))}
                    placeholder="Pastel Rose"
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-400 mb-1 font-medium">Product Description</label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Detailed artisanal craftsmanship notes..."
                  className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Material &amp; Care</label>
                  <textarea
                    rows={2}
                    value={formData.material_and_care}
                    onChange={(e) => setFormData((prev) => ({ ...prev, material_and_care: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Shipping &amp; Returns</label>
                  <textarea
                    rows={2}
                    value={formData.shipping_and_returns}
                    onChange={(e) => setFormData((prev) => ({ ...prev, shipping_and_returns: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Variants / Sizes Matrix */}
              <div className="bg-[#0b0d13] p-4 rounded-xl border border-gray-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-gray-200">Sizes &amp; Stock Matrix</h4>
                  <button
                    type="button"
                    onClick={handleAddSizeRow}
                    className="px-2.5 py-1 bg-gray-800 hover:bg-gray-700 text-amber-400 rounded-lg text-[11px]"
                  >
                    + Add Size
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {formData.sizes.map((s, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={s.size}
                        onChange={(e) => handleSizeChange(idx, 'size', e.target.value)}
                        placeholder="Size (e.g. M)"
                        className="w-20 px-2.5 py-1.5 bg-[#11141e] border border-gray-700 rounded-lg text-white"
                      />
                      <input
                        type="text"
                        value={s.sku || ''}
                        onChange={(e) => handleSizeChange(idx, 'sku', e.target.value)}
                        placeholder="SKU (optional)"
                        className="flex-1 px-2.5 py-1.5 bg-[#11141e] border border-gray-700 rounded-lg text-amber-300 font-mono text-[11px]"
                      />
                      <input
                        type="number"
                        min="0"
                        value={s.stock}
                        onChange={(e) => handleSizeChange(idx, 'stock', e.target.value)}
                        placeholder="Stock"
                        className="w-16 px-2.5 py-1.5 bg-[#11141e] border border-gray-700 rounded-lg text-white"
                      />
                      {formData.sizes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSizeRow(idx)}
                          className="p-1.5 text-gray-400 hover:text-red-400"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Object Storage Gallery */}
              <div className="bg-[#0b0d13] p-4 rounded-xl border border-gray-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-gray-200">Cloudflare R2 Media Gallery</h4>
                    <p className="text-[11px] text-gray-500">
                      Upload photos directly to Cloudflare R2 or pick an existing Vault asset.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {vaultAssets.length > 0 && (
                      <select
                        value=""
                        onChange={(e) => {
                          const picked = e.target.value;
                          if (picked && !formData.images.includes(picked)) {
                            setFormData((prev) => ({ ...prev, images: [...prev.images, picked] }));
                          }
                        }}
                        className="px-2.5 py-1.5 bg-[#11141e] border border-gray-700 rounded-lg text-xs text-gray-300 max-w-[190px]"
                      >
                        <option value="">+ Pick from R2 Vault...</option>
                        {vaultAssets.map((v) => (
                          <option key={v.key} value={v.url}>
                            {v.key}
                          </option>
                        ))}
                      </select>
                    )}
                    <label className="cursor-pointer flex items-center space-x-1.5 px-3 py-1.5 bg-[#4e342e] hover:bg-[#5d3f37] text-white rounded-lg text-xs transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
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

                <div className="flex flex-wrap gap-3 pt-2">
                  {formData.images.map((imgUrl, idx) => {
                    const resolved = resolveAssetUrl(imgUrl) || imgUrl;
                    return (
                      <div
                        key={idx}
                        className="relative w-16 h-20 rounded-lg overflow-hidden border border-gray-700 bg-gray-900 group"
                      >
                        <img src={resolved} alt={`Upload ${idx}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="absolute top-1 right-1 p-1 bg-red-600/90 text-white rounded-full opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                  {formData.images.length === 0 && (
                    <p className="text-gray-600 text-[11px] italic py-2">No images uploaded yet.</p>
                  )}
                </div>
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
                  {submitting ? 'Saving Item...' : editingProduct ? 'Save Changes' : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
