import type { DataSource } from 'typeorm';
import { Profile } from '../../entities';
import { notFound } from '../../lib/errors';
import type { ProfileDto } from './schemas';

const toDto = ({ id, name, email, role }: Profile): ProfileDto => ({ id, name, email, role });

export class ProfileService {
  constructor(private readonly db: DataSource) {}

  private get repo() {
    return this.db.getRepository(Profile);
  }

  async getDto(id: string): Promise<ProfileDto> {
    const profile = await this.repo.findOneBy({ id });
    if (!profile) throw notFound('Profile not found');
    return toDto(profile);
  }

  async listStaff(): Promise<ProfileDto[]> {
    return (await this.repo.find({ where: { role: 'staff' }, order: { name: 'ASC' } })).map(toDto);
  }
}
