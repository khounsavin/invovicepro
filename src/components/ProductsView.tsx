import { loadCategories, saveCategories } from '../initialData';
import React, { useRef, useState } from 'react';
import { 
  Search, 
  Plus, 
  Filter, 
  ArrowUpDown, 
  Cloud, 
  Building, 
  FileText,
  Shield, 
  HardDrive,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Trash2,
  Edit3,
  Package,
  PackagePlus
} from 'lucide-react';
import { Product, ProductStatus, WorkspaceSettings } from '../types';
import { formatCurrency, getCurrencyCode } from '../utils/currency';
import { prepareProductImage } from '../utils/productImage';


const normalizeCategoryName = (name: string) => name.trim().replace(/\s+/g, ' ');

interface ProductsViewProps {
  products: Product[];
  settings: WorkspaceSettings;
  onAddProduct: (product: Omit<Product, 'id'>) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
}

export default function ProductsView({
  products,
  settings,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct
}: ProductsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [sortBy, setSortBy] = useState('Newest');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [categoryOptions, setCategoryOptions] = useState<string[]>(loadCategories);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [categoryDraft, setCategoryDraft] = useState('');

  // Form Fields
  const [newProductName, setNewProductName] = useState('');
  const [newProductSku, setNewProductSku] = useState('');
  const [newProductCategory, setNewProductCategory] = useState('Uncategorized');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductStock, setNewProductStock] = useState('0');
  const [newProductLowStockThreshold, setNewProductLowStockThreshold] = useState('5');
  const [newProductDesc, setNewProductDesc] = useState('');
  const [productImage, setProductImage] = useState('');
  const [imageError, setImageError] = useState('');
  const [imageProcessing, setImageProcessing] = useState(false);
  const imageRequest = useRef(0);
  const [showStockAlerts, setShowStockAlerts] = useState(false);

  const categories = ['All Categories', ...categoryOptions];
  const productCategoryChoices = categoryOptions.length > 0 ? categoryOptions : ['Uncategorized'];

  React.useEffect(() => {
    const productCategoryNames = products
      .map(product => normalizeCategoryName(product.category))
      .filter(Boolean);
    const merged = Array.from(new Set([...categoryOptions, ...productCategoryNames]));

    if (merged.length !== categoryOptions.length) {
      setCategoryOptions(merged);
    }
  }, [products, categoryOptions]);

  React.useEffect(() => {
    saveCategories(categoryOptions);
  }, [categoryOptions]);

  const getIconIdForCategory = (category: string) => {
    const normalized = category.toLowerCase();
    if (normalized.includes('cloud') || normalized.includes('software') || normalized.includes('saas')) return 'cloud';
    if (normalized.includes('consult') || normalized.includes('service')) return 'account_balance';
    if (normalized.includes('device') || normalized.includes('equipment')) return 'hard_drive';
    return 'verified_user';
  };

  const resetProductForm = () => {
    imageRequest.current++;
    setProductImage('');
    setImageError('');
    setImageProcessing(false);
    setNewProductName('');
    setNewProductSku('');
    setNewProductCategory(categoryOptions[0] || 'Uncategorized');
    setNewProductPrice('');
    setNewProductStock('0');
    setNewProductLowStockThreshold('5');
    setNewProductDesc('');
    setEditingProduct(null);
  };

  const openAddProductForm = () => {
    resetProductForm();
    setShowAddForm(true);
  };

  const openEditProductForm = (product: Product) => {
    imageRequest.current++;
    setProductImage(product.imageUrl || '');
    setImageError('');
    setImageProcessing(false);
    setEditingProduct(product);
    setNewProductName(product.name);
    setNewProductSku(product.sku);
    setNewProductCategory(product.category);
    setNewProductPrice(String(product.unitPrice));
    setNewProductStock(String(product.stockQuantity));
    setNewProductLowStockThreshold(String(product.lowStockThreshold));
    setNewProductDesc(product.description || '');
    setShowAddForm(true);
  };

  const closeProductForm = () => {
    setShowAddForm(false);
    resetProductForm();
  };

  const handleImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const request = ++imageRequest.current;
    setImageProcessing(true);
    setImageError('');
    try {
      const image = await prepareProductImage(file);
      if (request === imageRequest.current) setProductImage(image);
    } catch (error) {
      if (request === imageRequest.current) setImageError(error instanceof Error ? error.message : 'Could not upload image.');
    } finally {
      if (request === imageRequest.current) setImageProcessing(false);
    }
  };

  const openAddCategoryForm = () => {
    setEditingCategory(null);
    setCategoryDraft('');
    setShowCategoryForm(true);
  };

  const openEditCategoryForm = (category: string) => {
    setEditingCategory(category);
    setCategoryDraft(category);
    setShowCategoryForm(true);
  };

  const closeCategoryForm = () => {
    setShowCategoryForm(false);
    setEditingCategory(null);
    setCategoryDraft('');
  };

  const handleCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const nextName = normalizeCategoryName(categoryDraft);
    if (!nextName) return;

    const nameExists = categoryOptions.some(
      category => category.toLowerCase() === nextName.toLowerCase() && category !== editingCategory
    );
    if (nameExists) return;

    if (editingCategory) {
      setCategoryOptions(prev => prev.map(category => category === editingCategory ? nextName : category));
      products
        .filter(product => product.category === editingCategory)
        .forEach(product => onUpdateProduct({
          ...product,
          category: nextName,
          icon: getIconIdForCategory(nextName)
        }));

      if (categoryFilter === editingCategory) setCategoryFilter(nextName);
      if (newProductCategory === editingCategory) setNewProductCategory(nextName);
    } else {
      setCategoryOptions(prev => [...prev, nextName]);
      setNewProductCategory(nextName);
    }

    closeCategoryForm();
  };

  const handleDeleteCategory = (categoryToDelete: string) => {
    const remaining = categoryOptions.filter(category => category !== categoryToDelete);
    const fallbackCategory = remaining[0] || 'Uncategorized';
    const nextCategories = remaining.length > 0 ? remaining : [fallbackCategory];

    setCategoryOptions(nextCategories);
    products
      .filter(product => product.category === categoryToDelete)
      .forEach(product => onUpdateProduct({
        ...product,
        category: fallbackCategory,
        icon: getIconIdForCategory(fallbackCategory)
      }));

    if (categoryFilter === categoryToDelete) setCategoryFilter('All Categories');
    if (newProductCategory === categoryToDelete) setNewProductCategory(fallbackCategory);
  };

  const getIconForCategory = (category: string) => {
    const normalized = category.toLowerCase();
    if (normalized.includes('cloud') || normalized.includes('software') || normalized.includes('saas')) {
      return <Cloud className="w-5 h-5 text-primary" />;
    }
    if (normalized.includes('consult') || normalized.includes('service')) {
      return <Building className="w-5 h-5 text-secondary" />;
    }
    if (normalized.includes('device') || normalized.includes('equipment')) {
      return <HardDrive className="w-5 h-5 text-error" />;
    }
    if (normalized.includes('secure') || normalized.includes('compliance')) {
      return <Shield className="w-5 h-5 text-primary" />;
    }
    return <FileText className="w-5 h-5 text-secondary" />;
  };

  const getBgForCategory = (category: string) => {
    const normalized = category.toLowerCase();
    if (normalized.includes('cloud') || normalized.includes('software') || normalized.includes('saas')) return 'bg-primary-fixed';
    if (normalized.includes('consult') || normalized.includes('service')) return 'bg-secondary-fixed';
    if (normalized.includes('device') || normalized.includes('equipment')) return 'bg-error-container';
    if (normalized.includes('secure') || normalized.includes('compliance')) return 'bg-primary-fixed';
    return 'bg-surface-container';
  };

  const handleProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (imageProcessing) return;
    if (!newProductName || !newProductSku || !newProductPrice) return;

    const stockQuantity = Math.max(0, parseInt(newProductStock, 10) || 0);
    const lowStockThreshold = Math.max(0, parseInt(newProductLowStockThreshold, 10) || 0);
    const productPayload = {
      name: newProductName,
      sku: newProductSku,
      category: newProductCategory,
      unitPrice: parseFloat(newProductPrice) || 0,
      stockQuantity,
      lowStockThreshold,
      status: stockQuantity <= 0 ? 'Out of Stock' as ProductStatus : stockQuantity <= lowStockThreshold ? 'Low Stock' as ProductStatus : 'In Stock' as ProductStatus,
      description: newProductDesc,
      imageUrl: productImage || undefined,
      icon: getIconIdForCategory(newProductCategory)
    };

    if (editingProduct) {
      onUpdateProduct({
        ...productPayload,
        id: editingProduct.id
      });
    } else {
      onAddProduct(productPayload);
    }

    closeProductForm();
  };

  // Filter & Sort Logic
  const filteredProducts = products.filter(p => {
    const matchesSearch = 
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.description || '').toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory = categoryFilter === 'All Categories' || p.category === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (sortBy === 'Price: High to Low') return b.unitPrice - a.unitPrice;
    if (sortBy === 'Price: Low to High') return a.unitPrice - b.unitPrice;
    if (sortBy === 'Stock Level') {
      const stockPriority = { 'In Stock': 4, 'Active': 3, 'Low Stock': 2, 'Out of Stock': 1 };
      return (stockPriority[a.status] || 0) - (stockPriority[b.status] || 0);
    }
    // "Newest" - simple comparison of IDs/Index
    return b.id.localeCompare(a.id);
  });

  // Pagination
  const itemsPerPage = 6;
  const totalPages = Math.ceil(sortedProducts.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedProducts = sortedProducts.slice(startIndex, startIndex + itemsPerPage);

  const formatMoney = (val: number) => formatCurrency(val, settings.currency);
  const currencyCode = getCurrencyCode(settings.currency);

  // Calculate totals
  const totalAssetValue = products.reduce((sum, p) => sum + (p.unitPrice * p.stockQuantity), 0);
  const lowStockProducts = products.filter(p => p.stockQuantity <= p.lowStockThreshold);
  const lowStockCount = lowStockProducts.length;
  const getCategoryCount = (category: string) => products.filter(product => product.category === category).length;
  const catalogHighlights = [...products].sort((a, b) => b.unitPrice - a.unitPrice).slice(0, 2);

  return (
    <div className="page-view catalog-view space-y-lg animate-fade-in font-sans">
      {/* Top Title and Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-md mb-xl">
        <div>
          <h2 className="font-display text-headline-lg font-bold text-primary">Catalog</h2>
          <p className="text-secondary text-body-md font-sans">Manage reusable services, products, pricing, and availability.</p>
        </div>
        <button 
          onClick={openAddProductForm}
          className="bg-primary-container text-white px-xl py-3 rounded-xl font-sans font-semibold hover:opacity-90 transition-all flex items-center gap-2 shadow-sm hover:translate-y-[-1px]"
        >
          <Plus className="w-4 h-4" /> Add Product
        </button>
      </div>

      {/* Main Grid Layout */}
      {products.length === 0 ? (
        <div className="page-empty-state bg-surface-container-lowest p-2xl rounded-2xl border border-outline-variant border-dashed text-center py-20 space-y-md shadow-sm mx-auto my-12">
          <div className="relative w-20 h-20 mx-auto flex items-center justify-center bg-primary-container/10 rounded-full border border-primary/20">
            <Package className="w-9 h-9 text-primary" />
            <div className="absolute -bottom-1 -right-1 bg-primary text-white p-1 rounded-full border-2 border-white shadow-sm">
              <Plus className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="font-display text-lg font-bold text-primary">Catalog Your Services & Products</h3>
            <p className="text-secondary text-sm max-w-md mx-auto">
              Build your itemized registry with custom SKUs, unit pricing, and status parameters to instantly add them as line items in new invoices.
            </p>
          </div>
          <button
            onClick={openAddProductForm}
            className="inline-flex items-center gap-2 bg-primary text-white px-lg py-2.5 rounded-xl font-semibold hover:opacity-95 hover:translate-y-[-1px] transition-all text-sm shadow-sm"
          >
            <PackagePlus className="w-4 h-4" /> Add Your First Product
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-lg">
          {/* Left Column: Products List Table */}
          <div className="col-span-12 lg:col-span-9 space-y-lg">
            {/* Filters Bar */}
            <div className="catalog-filters bg-white rounded-xl border border-outline-variant p-md flex flex-wrap items-center gap-md shadow-sm">
              <div className="flex-1 min-w-[240px] flex items-center gap-2 border border-outline-variant rounded-lg px-3 py-1.5 bg-surface-container-lowest">
                <Filter className="w-4 h-4 text-on-surface-variant" />
                <select 
                  value={categoryFilter}
                  onChange={(e) => { setCategoryFilter(e.target.value); setCurrentPage(1); }}
                  className="bg-transparent border-none focus:ring-0 font-semibold text-sm w-full outline-none py-1 cursor-pointer text-on-surface"
                >
                  {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>

              <div className="flex items-center gap-2 border border-outline-variant rounded-lg px-3 py-1.5 bg-surface-container-lowest">
                <ArrowUpDown className="w-4 h-4 text-on-surface-variant" />
                <select 
                  value={sortBy}
                  onChange={(e) => { setSortBy(e.target.value); setCurrentPage(1); }}
                  className="bg-transparent border-none focus:ring-0 font-semibold text-sm outline-none py-1 cursor-pointer text-on-surface"
                >
                  <option value="Newest">Sort by: Newest</option>
                  <option value="Price: High to Low">Price: High to Low</option>
                  <option value="Price: Low to High">Price: Low to High</option>
                  <option value="Stock Level">Stock Level</option>
                </select>
              </div>

              <div className="catalog-search-field relative ml-auto">
                <span className="pointer-events-none absolute inset-y-0 left-0 z-10 flex w-10 items-center justify-center text-outline">
                  <Search className="w-4 h-4" />
                </span>
                <input 
                  type="text" 
                  aria-label="Search catalog"
                  placeholder="Search catalog..."
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  className="w-full pl-10 pr-md py-1.5 bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:outline-none text-xs transition-all"
                />
              </div>
            </div>

            {/* Products Table Card */}
            <div className="data-table-card bg-white rounded-xl border border-outline-variant overflow-hidden shadow-sm">
              {filteredProducts.length === 0 ? (
                <div className="p-2xl text-center py-16 space-y-md">
                  <div className="w-16 h-16 mx-auto flex items-center justify-center bg-surface-container-high rounded-full border border-outline-variant">
                    <Inbox className="w-6 h-6 text-outline" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-sans font-bold text-on-surface text-base">No items matched your filters</h4>
                    <p className="empty-state-copy text-secondary text-xs">
                      Try clearing the category filter or searching for another keyword to locate catalog products.
                    </p>
                  </div>
                  <button 
                    onClick={() => { setSearchTerm(''); setCategoryFilter('All Categories'); }}
                    className="inline-flex items-center gap-1.5 text-primary font-semibold hover:underline text-sm font-sans"
                  >
                    Reset Active Filters
                  </button>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                  <table className="product-table w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-container-low text-on-surface-variant font-semibold text-xs uppercase tracking-wider border-b border-outline-variant">
                        <th className="px-lg py-3.5">Product / Service</th>
                        <th className="px-lg py-3.5">SKU</th>
                        <th className="px-lg py-3.5">Category</th>
                        <th className="px-lg py-3.5">Unit Price</th>
                        <th className="px-lg py-3.5">Stock</th>
                        <th className="px-lg py-3.5">Status</th>
                        <th className="px-lg py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {paginatedProducts.map(p => (
                        <tr key={p.id} className="hover:bg-surface-container-low/40 transition-colors group">
                          <td className="px-lg py-3.5 product-service-cell">
                            <div className="flex items-center gap-3">
                              <div className={`h-10 w-10 ${getBgForCategory(p.category)} rounded-lg flex items-center justify-center`}>
                                {p.imageUrl ? <img src={p.imageUrl} alt={p.name} className="w-full h-full rounded-lg object-contain bg-white" loading="lazy" /> : getIconForCategory(p.category)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-primary font-sans text-sm whitespace-nowrap">{p.name}</div>
                                <div className="product-description text-xs text-secondary font-sans leading-snug">
                                  {p.description || 'No description'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td data-label="SKU" className="px-lg py-3.5 font-mono text-on-surface-variant text-sm">
                            {p.sku}
                          </td>
                          <td className="px-lg py-3.5">
                            <span className="px-2.5 py-0.5 bg-secondary-container text-on-secondary-container rounded-full text-[10px] font-bold border border-outline-variant/30 uppercase">
                              {p.category}
                            </span>
                          </td>
                          <td data-label="Unit price" className="px-lg py-3.5 font-bold font-mono text-on-surface text-sm">
                            {formatMoney(p.unitPrice)}
                          </td>
                          <td data-label="Stock" className="px-lg py-3.5 font-mono text-on-surface text-sm">
                            <span className="font-bold">{p.stockQuantity}</span>
                            <span className="text-[10px] text-secondary block">Alert at {p.lowStockThreshold}</span>
                          </td>
                          <td className="px-lg py-3.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold font-sans">
                              <span className={`w-2.5 h-2.5 rounded-full ${
                                p.status === 'Active' || p.status === 'In Stock' ? 'bg-tertiary-fixed-dim' :
                                p.status === 'Low Stock' ? 'bg-secondary-fixed-dim' : 'bg-error'
                              }`}></span>
                              <span className={
                                p.status === 'Active' || p.status === 'In Stock' ? 'text-on-tertiary-fixed-variant' :
                                p.status === 'Low Stock' ? 'text-secondary' : 'text-error'
                              }>
                                {p.status}
                              </span>
                            </div>
                          </td>
                          <td className="px-lg py-3.5 text-right">
                            <div className="flex justify-end gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                aria-label={`Edit ${p.name}`}
                                onClick={() => openEditProductForm(p)}
                                className="p-1.5 text-outline hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                                title="Edit Product"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                aria-label={`Delete ${p.name}`}
                                onClick={() => onDeleteProduct(p.id)}
                                className="p-1.5 text-outline hover:text-error hover:bg-error-container/20 rounded-lg transition-all"
                                title="Delete Product"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>

                  {/* Pagination Banner */}
                  <div className="px-lg py-3.5 bg-surface-container-lowest border-t border-outline-variant flex items-center justify-between font-sans">
                    <span className="text-xs text-secondary font-medium">
                      Showing {startIndex + 1}-{Math.min(startIndex + itemsPerPage, sortedProducts.length)} of {sortedProducts.length} products
                    </span>
                    <div className="flex items-center gap-1">
                      <button 
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                        className="p-1 rounded border border-outline-variant hover:bg-surface-container transition-colors disabled:opacity-50"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      {Array.from({ length: totalPages }).map((_, i) => (
                        <button 
                          key={i}
                          onClick={() => setCurrentPage(i + 1)}
                          className={`w-7 h-7 rounded text-xs font-semibold ${currentPage === i + 1 ? 'bg-primary text-white' : 'hover:bg-surface-container text-on-surface'}`}
                        >
                          {i + 1}
                        </button>
                      ))}
                      <button 
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages}
                        className="p-1 rounded border border-outline-variant hover:bg-surface-container transition-colors disabled:opacity-50"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

        {/* Right Column: Sidebar Analytics Panel */}
        <div className="col-span-12 lg:col-span-3 space-y-lg">
          {/* Stat Box */}
          <div className="bg-primary-container p-lg rounded-xl text-white shadow-sm relative overflow-hidden">
            <div className="relative z-10 font-sans">
              <div className="text-on-primary-container text-[10px] font-bold uppercase tracking-wider mb-1">Total Asset Value</div>
              <div className="text-2xl font-bold font-display tracking-tight leading-tight break-words">{formatMoney(totalAssetValue)}</div>
              <div className="flex items-center gap-1 text-[11px] mt-4 text-on-primary-container/80 font-semibold">
                {products.length} {products.length === 1 ? 'item' : 'items'} in catalog
              </div>
            </div>
            <Cloud className="absolute -bottom-6 -right-6 w-28 h-28 opacity-10" />
          </div>

          {/* Categories list count widget */}
          <div className="bg-white rounded-xl border border-outline-variant shadow-sm p-md font-sans">
            <div className="border-b border-outline-variant pb-2 mb-3 flex justify-between items-center">
              <h3 className="font-bold text-sm text-primary">Categories Breakdowns</h3>
              <button
                type="button"
                onClick={openAddCategoryForm}
                className="inline-flex items-center gap-1 text-[10px] bg-secondary-container px-2 py-1 rounded-full text-on-secondary-container font-bold hover:bg-surface-container-high transition-colors"
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
            {showCategoryForm && (
              <form onSubmit={handleCategorySubmit} className="mb-3 p-2 bg-surface-container-low rounded-lg border border-outline-variant space-y-2">
                <input
                  type="text"
                  value={categoryDraft}
                  onChange={(e) => setCategoryDraft(e.target.value)}
                  placeholder="Category name"
                  className="w-full rounded-md border border-outline-variant px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                  autoFocus
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={closeCategoryForm}
                    className="px-2 py-1 text-[10px] font-bold text-secondary hover:text-primary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-2 py-1 rounded-md bg-primary text-white text-[10px] font-bold"
                  >
                    {editingCategory ? 'Save' : 'Create'}
                  </button>
                </div>
              </form>
            )}
            <div className="space-y-2">
              {categoryOptions.length === 0 ? (
                <div className="p-3 bg-surface-container-low rounded-lg border border-dashed border-outline-variant text-xs text-secondary text-center">
                  Categories will appear after you add them or create catalog items.
                </div>
              ) : (
                categoryOptions.map((category, idx) => (
                  <div key={category} className="flex items-center justify-between gap-2 text-xs font-medium text-on-surface hover:bg-surface-container/30 p-1 rounded transition-colors">
                    <button
                      type="button"
                      onClick={() => { setCategoryFilter(category); setCurrentPage(1); }}
                      className="min-w-0 flex-1 flex items-center gap-2 text-left"
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${
                        idx % 4 === 0 ? 'bg-primary' :
                        idx % 4 === 1 ? 'bg-tertiary-fixed-dim' :
                        idx % 4 === 2 ? 'bg-secondary' : 'bg-outline'
                      }`}></span>
                      <span className="truncate">{category}</span>
                    </button>
                    <span className="text-secondary font-bold font-mono">{getCategoryCount(category)}</span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openEditCategoryForm(category)}
                        className="p-1 text-outline hover:text-primary hover:bg-primary/10 rounded transition-colors"
                        title="Edit category"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(category)}
                        className="p-1 text-outline hover:text-error hover:bg-error-container/20 rounded transition-colors"
                        title="Delete category"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Catalog highlights */}
          <div className="bg-white rounded-xl border border-outline-variant shadow-sm p-md font-sans">
            <h3 className="font-bold text-sm text-primary border-b border-outline-variant pb-2 mb-3">Catalog Highlights</h3>
            <div className="space-y-3.5">
              {catalogHighlights.map(product => (
                <div key={product.id} className="flex gap-2.5 items-center">
                  <div className="h-9 w-9 bg-surface-container-high rounded border border-outline-variant flex items-center justify-center text-primary">
                    {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="w-full h-full rounded object-contain bg-white" loading="lazy" /> : getIconForCategory(product.category)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-on-surface truncate">{product.name}</div>
                    <div className="text-[10px] text-secondary font-medium">{product.category || 'Uncategorized'}</div>
                  </div>
                  <span className="text-on-surface text-xs font-bold font-mono">{formatMoney(product.unitPrice)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Inventory Alerts Banner */}
          <div className="bg-surface-container-high p-4 rounded-xl border border-outline-variant border-dashed text-center font-sans">
            <ShieldAlert className="w-8 h-8 text-primary mx-auto mb-2" />
            <h4 className="font-bold text-xs text-on-surface mb-1">Inventory Alerts</h4>
            <p className={`text-[10px] leading-normal mb-3 font-semibold ${lowStockCount > 0 ? 'text-error' : 'text-secondary'}`}>
              <strong>{lowStockCount}</strong> {lowStockCount === 1 ? 'item is' : 'items are'} currently low in stock or out. Would you like to re-order now?
            </p>
            <button
              type="button"
              onClick={() => setShowStockAlerts(current => !current)}
              className="w-full py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-[11px] font-bold hover:bg-surface-container-low transition-colors text-on-surface shadow-xs"
            >
              {showStockAlerts ? 'Hide Stock Alerts' : 'Review Stock Alerts'}
            </button>
            {showStockAlerts && (
              <div className="mt-3 space-y-2 text-left">
                {lowStockProducts.length === 0 ? (
                  <p className="text-[10px] text-secondary text-center">All products are above their alert levels.</p>
                ) : lowStockProducts.map(product => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => openEditProductForm(product)}
                    className="w-full flex items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-2 hover:bg-surface-container-low"
                  >
                    <span className="min-w-0 text-[10px] font-bold truncate">{product.name}</span>
                    <span className={`shrink-0 text-[10px] font-mono font-bold ${product.stockQuantity === 0 ? 'text-error' : 'text-secondary'}`}>
                      {product.stockQuantity} left
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Add Product Modal (Triggered by state) */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in p-4">
          <div className="product-form-panel bg-white rounded-2xl border border-outline-variant shadow-2xl overflow-hidden animate-slide-up">
            <div className="px-lg py-4 border-b border-outline-variant bg-surface-container-low/35 flex justify-between items-center">
              <h3 className="font-display text-base font-bold text-primary">
                {editingProduct ? 'Edit Product or Service' : 'Add New Product or Service'}
              </h3>
              <button 
                onClick={closeProductForm}
                className="text-secondary hover:text-primary font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleProductSubmit} className="product-form-body p-lg space-y-md overflow-y-auto">
              <div className="grid grid-cols-2 gap-md">
                <div className="col-span-2 rounded-xl border border-outline-variant p-3 space-y-2">
                  <label htmlFor="product-image" className="block text-xs font-bold text-secondary uppercase tracking-wider">Product image</label>
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 shrink-0 rounded-lg border border-outline-variant bg-surface-container-low flex items-center justify-center overflow-hidden">
                      {productImage ? <img src={productImage} alt="Product image preview" className="w-full h-full object-contain bg-white" /> : <Package className="w-6 h-6 text-outline" />}
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <input id="product-image" type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageChange} className="block w-full min-w-0 text-xs text-secondary file:mr-2 file:rounded-lg file:border-0 file:bg-secondary-container file:px-3 file:py-2 file:font-semibold file:text-primary" />
                      {productImage && <button type="button" onClick={() => { imageRequest.current++; setProductImage(''); setImageError(''); setImageProcessing(false); }} className="text-xs font-semibold text-error">Remove image</button>}
                    </div>
                  </div>
                  <p className="text-xs text-secondary">JPG, PNG, or WebP, up to 10 MB. Images are resized automatically.</p>
                  {imageProcessing && <p role="status" className="text-xs text-primary">Preparing image...</p>}
                  {imageError && <p role="alert" className="text-xs text-error">{imageError}</p>}
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1">Product Name *</label>
                  <input 
                    type="text" 
                    required
                    placeholder="e.g. Premium Support Plus"
                    value={newProductName}
                    onChange={(e) => setNewProductName(e.target.value)}
                    className="w-full border border-outline-variant rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1">SKU / Code *</label>
                  <input 
                    type="text" 
                    required
                    placeholder="e.g. SKU-SUPP-99"
                    value={newProductSku}
                    onChange={(e) => setNewProductSku(e.target.value)}
                    className="w-full border border-outline-variant rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1">Category</label>
                  <select 
                    value={newProductCategory}
                    onChange={(e) => setNewProductCategory(e.target.value)}
                    className="w-full border border-outline-variant rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary focus:outline-none bg-white cursor-pointer transition-all"
                  >
                    {productCategoryChoices.map(category => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1">Unit Price ({currencyCode}) *</label>
                  <input 
                    type="number" 
                    required
                    step="0.01"
                    placeholder="e.g. 299.00"
                    value={newProductPrice}
                    onChange={(e) => setNewProductPrice(e.target.value)}
                    className="w-full border border-outline-variant rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1">Stock Quantity *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={newProductStock}
                    onChange={(e) => setNewProductStock(e.target.value)}
                    className="w-full border border-outline-variant rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1">Low Stock Alert At *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={newProductLowStockThreshold}
                    onChange={(e) => setNewProductLowStockThreshold(e.target.value)}
                    className="w-full border border-outline-variant rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1">Description</label>
                  <textarea 
                    placeholder="Describe the product or subscription terms..."
                    value={newProductDesc}
                    onChange={(e) => setNewProductDesc(e.target.value)}
                    rows={2}
                    className="w-full border border-outline-variant rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-all resize-none"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-md justify-end border-t border-outline-variant">
                <button 
                  type="button" 
                  onClick={closeProductForm}
                  className="px-md py-2 border border-outline-variant rounded-lg hover:bg-surface-container transition-colors text-sm font-semibold"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={imageProcessing}
                  className="px-lg py-2 bg-primary-container text-white rounded-lg hover:opacity-95 transition-all text-sm font-semibold shadow-md disabled:opacity-50"
                >
                  {editingProduct ? 'Save Changes' : 'Register Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
