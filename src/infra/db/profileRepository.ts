import {
  defaultProfile,
  validateProfileName,
  type Profile,
} from '../../domain/profile/profile';
import type { ProfileRepository } from '../../domain/profile/repository';
import type { AppDb } from './db';

export class DexieProfileRepository implements ProfileRepository {
  constructor(private readonly db: AppDb) {}

  async get(): Promise<Profile> {
    return this.db.transaction('rw', this.db.profile, async () => {
      const existing = await this.db.profile.get(1);
      if (existing) return existing;
      const created = defaultProfile();
      await this.db.profile.put(created);
      return created;
    });
  }

  async setName(name: string): Promise<Profile> {
    const error = validateProfileName(name);
    if (error) throw new Error(error);
    return this.write({ name: name.trim(), name_prompted: true });
  }

  async markPrompted(): Promise<Profile> {
    return this.write({ name_prompted: true });
  }

  private async write(change: Partial<Profile>): Promise<Profile> {
    return this.db.transaction('rw', this.db.profile, async () => {
      const current = (await this.db.profile.get(1)) ?? defaultProfile();
      const next: Profile = { ...current, ...change, id: 1, updated_at: new Date().toISOString() };
      await this.db.profile.put(next);
      return next;
    });
  }
}
