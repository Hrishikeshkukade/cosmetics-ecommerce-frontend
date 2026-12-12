import { adminApi, catalogApi } from '@/api/endpoints';
import type { Category } from '@/api/types';
import { TaxonomyPage, type TaxonomyConfig } from './TaxonomyPage';

const config: TaxonomyConfig<Category> = {
  singular: 'Category',
  plural: 'Categories',
  description: 'Group products so customers can find them quickly.',
  imageField: 'imageUrl',
  imageLabel: 'Image link',
  queryKey: 'categories',
  list: catalogApi.allCategories,
  create: adminApi.createCategory,
  update: adminApi.updateCategory,
  deactivate: adminApi.deactivateCategory,
  activate: adminApi.activateCategory,
};

export default function CategoriesPage() {
  return <TaxonomyPage config={config} />;
}
