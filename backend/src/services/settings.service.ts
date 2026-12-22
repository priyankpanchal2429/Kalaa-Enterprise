import { AppSettingsModel, type IAppSettings } from '../database/index.js';

export class SettingsService {
  static async getGlobal(): Promise<IAppSettings> {
    const settings = await AppSettingsModel.findOneAndUpdate(
      { key: 'GLOBAL' },
      { $setOnInsert: { key: 'GLOBAL' } },
      { upsert: true, new: true },
    );
    return settings;
  }

  static async updateGlobal(patch: Record<string, unknown>): Promise<IAppSettings> {
    const settings = await AppSettingsModel.findOneAndUpdate(
      { key: 'GLOBAL' },
      { $set: patch },
      { new: true, upsert: true, runValidators: true },
    );
    return settings;
  }

  static async getPublicInfo() {
    const s = await this.getGlobal();
    return {
      companyName: s.companyName,
      logoUrl: s.logoUrl,
      address: s.address,
      mobile: s.mobile,
      whatsappNumber: s.whatsappNumber,
      gstNumber: s.gstNumber,
      currency: s.currency,
      units: s.units,
      allowSelfRegistration: s.allowSelfRegistration,
    };
  }
}
