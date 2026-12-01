import * as migration_20261115_000028_initial_solarshare_schema from './20261115_000028_initial_solarshare_schema';
import * as migration_20261119_164005_add_meter_device_channel from './20261119_164005_add_meter_device_channel';
import * as migration_20261123_041906_add_esp32_monitor_readings from './20261123_041906_add_esp32_monitor_readings';
import * as migration_20261123_042659_add_esp32_monitor_adapter from './20261123_042659_add_esp32_monitor_adapter';
import * as migration_20261129_000001_add_cash_payment_provider from './20261129_000001_add_cash_payment_provider';
import * as migration_20261129_040141_verify_cash_provider_enum from './20261129_040141_verify_cash_provider_enum';
import * as migration_20261201_111759 from './20261201_111759';

export const migrations = [
  {
    up: migration_20261115_000028_initial_solarshare_schema.up,
    down: migration_20261115_000028_initial_solarshare_schema.down,
    name: '20261115_000028_initial_solarshare_schema',
  },
  {
    up: migration_20261119_164005_add_meter_device_channel.up,
    down: migration_20261119_164005_add_meter_device_channel.down,
    name: '20261119_164005_add_meter_device_channel',
  },
  {
    up: migration_20261123_041906_add_esp32_monitor_readings.up,
    down: migration_20261123_041906_add_esp32_monitor_readings.down,
    name: '20261123_041906_add_esp32_monitor_readings',
  },
  {
    up: migration_20261123_042659_add_esp32_monitor_adapter.up,
    down: migration_20261123_042659_add_esp32_monitor_adapter.down,
    name: '20261123_042659_add_esp32_monitor_adapter',
  },
  {
    up: migration_20261129_000001_add_cash_payment_provider.up,
    down: migration_20261129_000001_add_cash_payment_provider.down,
    name: '20261129_000001_add_cash_payment_provider',
  },
  {
    up: migration_20261129_040141_verify_cash_provider_enum.up,
    down: migration_20261129_040141_verify_cash_provider_enum.down,
    name: '20261129_040141_verify_cash_provider_enum',
  },
  {
    up: migration_20261201_111759.up,
    down: migration_20261201_111759.down,
    name: '20261201_111759'
  },
];
