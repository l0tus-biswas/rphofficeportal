import { ConfirmService } from '../../../ui/feedback.service';
import { Component, OnInit, inject } from '@angular/core';
import { forkJoin } from 'rxjs';
import { DtColumn } from '../../../ui/data-table/data-table.component';
import { ProductTypeService, ProductType, PRODUCT_CATEGORIES } from '../../../services/product-type.service';

@Component({
  selector: 'app-product-management',
  templateUrl: './product-management.component.html',
  styleUrls: ['./product-management.component.css', '../admin-shared.css']
})
export class ProductManagementComponent implements OnInit {
  private confirmSvc = inject(ConfirmService);
  products: ProductType[] = [];
  filteredProducts: ProductType[] = [];
  loading = false;
  error = '';
  success = '';

  showForm = false;
  editMode = false;
  currentProduct: Partial<ProductType> = {};

  categories = PRODUCT_CATEGORIES;
  filterCategory = 'all';
  filterStatus = 'active';
  searchTerm = '';

  columns: DtColumn[] = [
    { key: 'name', label: 'Product', locked: true },
    { key: 'category', label: 'Category' },
    { key: 'status', label: 'Status', value: (p: any) => p.isActive ? 'Active' : 'Inactive' },
    { key: 'addedBy', label: 'Added by', value: (p: any) => p.addedBy?.name || '' },
    { key: 'createdAt', label: 'Created', type: 'date' }
  ];

  async bulkDeactivate(rows: any[], clear: () => void): Promise<void> {
    const targets = rows.filter(r => r.isActive);
    if (!targets.length) { clear(); return; }
    if (!(await this.confirmSvc.ask(`Deactivate ${targets.length} product${targets.length === 1 ? '' : 's'}?`))) return;
    forkJoin(targets.map(r => this.productTypeService.deactivateProduct(r._id!))).subscribe({
      next: () => { this.success = `${targets.length} product${targets.length === 1 ? '' : 's'} deactivated`; clear(); this.loadProducts(); setTimeout(() => this.success = '', 3000); },
      error: (err) => { this.error = err.error?.message || 'Failed to deactivate some products'; this.loadProducts(); }
    });
  }

  bulkActivate(rows: any[], clear: () => void): void {
    const targets = rows.filter(r => !r.isActive);
    if (!targets.length) { clear(); return; }
    forkJoin(targets.map(r => this.productTypeService.updateProduct(r._id!, { isActive: true }))).subscribe({
      next: () => { this.success = `${targets.length} product${targets.length === 1 ? '' : 's'} re-activated`; clear(); this.loadProducts(); setTimeout(() => this.success = '', 3000); },
      error: (err) => { this.error = err.error?.message || 'Failed to activate some products'; this.loadProducts(); }
    });
  }

  constructor(private productTypeService: ProductTypeService) {}

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    this.loading = true;
    this.error = '';

    this.productTypeService.getProducts().subscribe({
      next: (response) => {
        this.products = response.products;
        this.applyFilters();
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.message || 'Failed to load products';
        this.loading = false;
      }
    });
  }

  applyFilters(): void {
    this.filteredProducts = this.products.filter(p => {
      const matchCat  = this.filterCategory === 'all' || p.category === this.filterCategory;
      const matchStat = this.filterStatus === 'all'
        || (this.filterStatus === 'active' && p.isActive)
        || (this.filterStatus === 'inactive' && !p.isActive);
      const matchSearch = !this.searchTerm ||
        p.name.toLowerCase().includes(this.searchTerm.toLowerCase());
      return matchCat && matchStat && matchSearch;
    });
  }

  onFilterChange(): void {
    this.applyFilters();
  }

  openNewForm(): void {
    this.showForm = true;
    this.editMode = false;
    this.currentProduct = { name: '', category: 'Life Insurance', isActive: true };
  }

  editProduct(product: ProductType): void {
    this.showForm = true;
    this.editMode = true;
    this.currentProduct = { ...product };
  }

  cancelForm(): void {
    this.showForm = false;
    this.editMode = false;
    this.currentProduct = {};
  }

  saveProduct(): void {
    if (!this.currentProduct.name?.trim() || !this.currentProduct.category) {
      this.error = 'Product name and category are required';
      return;
    }

    if (this.editMode && this.currentProduct._id) {
      this.productTypeService.updateProduct(this.currentProduct._id, this.currentProduct).subscribe({
        next: () => {
          this.success = 'Product updated successfully';
          this.cancelForm();
          this.loadProducts();
          setTimeout(() => this.success = '', 3000);
        },
        error: (err) => {
          this.error = err.error?.message || 'Failed to update product';
        }
      });
    } else {
      this.productTypeService.createProduct(this.currentProduct).subscribe({
        next: () => {
          this.success = 'Product created successfully';
          this.cancelForm();
          this.loadProducts();
          setTimeout(() => this.success = '', 3000);
        },
        error: (err) => {
          this.error = err.error?.message || 'Failed to create product';
        }
      });
    }
  }

  async toggleActive(product: ProductType): Promise<void> {
    const action = product.isActive ? 'deactivate' : 're-activate';
    if (!(await this.confirmSvc.ask(`Are you sure you want to ${action} "${product.name}"?`))) return;

    const update = product.isActive
      ? this.productTypeService.deactivateProduct(product._id!)
      : this.productTypeService.updateProduct(product._id!, { isActive: true });

    update.subscribe({
      next: () => {
        this.success = `Product ${action}d successfully`;
        this.loadProducts();
        setTimeout(() => this.success = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message || `Failed to ${action} product`;
      }
    });
  }

  getCategoryBadgeClass(category: string): string {
    return 'chip';
  }

  async deleteProduct(product: ProductType): Promise<void> {
    if (!(await this.confirmSvc.ask(`Are you sure you want to delete "${product.name}"? This will deactivate the product.`))) return;

    this.productTypeService.deactivateProduct(product._id!).subscribe({
      next: () => {
        this.success = 'Product deleted successfully';
        this.loadProducts();
        setTimeout(() => this.success = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Failed to delete product';
      }
    });
  }

  get activeCount(): number {
    return this.products.filter(p => p.isActive).length;
  }

  get inactiveCount(): number {
    return this.products.filter(p => !p.isActive).length;
  }
}
