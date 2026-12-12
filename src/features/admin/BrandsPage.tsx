import { adminApi, catalogApi } from '@/api/endpoints';
import type { Brand } from '@/api/types';
import { TaxonomyPage, type TaxonomyConfig } from './TaxonomyPage';

const config: TaxonomyConfig<Brand> = {
  singular: 'Brand',
  plural: 'Brands',
  description: 'The brands you distribute.',
  imageField: 'logoUrl',
  imageLabel: 'Logo link',
  queryKey: 'brands',
  list: catalogApi.allBrands,
  create: adminApi.createBrand,
  update: adminApi.updateBrand,
  deactivate: adminApi.deactivateBrand,
  activate: adminApi.activateBrand,
};

export default function BrandsPage() {
  return <TaxonomyPage config={config} />;
}
