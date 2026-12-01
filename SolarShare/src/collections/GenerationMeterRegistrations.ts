import type { CollectionConfig } from 'payload'
import { ownerOrCustomerAccess } from '@/lib/finance-access'

export const GenerationMeterRegistrations: CollectionConfig = {
  slug: 'generation-meter-registrations',
  admin: { hidden: true },
  access: {
    create: () => false,
    read: ownerOrCustomerAccess,
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'solarOwner', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'system', type: 'relationship', relationTo: 'solar-systems', required: true, index: true },
    { name: 'meterIdentifier', type: 'text', required: true, unique: true, index: true },
    {
      name: 'source',
      type: 'select',
      required: true,
      options: ['smart-meter', 'inverter-feed', 'utility-feed', 'manual-audited'],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      index: true,
      options: ['pending', 'active', 'suspended'],
    },
    { name: 'lastCumulativeKWh', type: 'number', min: 0 },
    { name: 'lastReadingAt', type: 'date', index: true },
  ],
}