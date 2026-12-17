import {
  MUTATE_TYPES,
  PROFILETYPE,
  SchoolVisitAction,
  SchoolVisitType,
  TABLES,
  TableTypes,
} from '../../../common/constants';
import logger from '../../../utility/logger';
import { ServiceConfig } from '../../ServiceConfig';
import { getQueuedVisitSnapshot } from '../../offline/fcTouchPointOfflineQueue';
import { SupabaseApiAssignmentAssessments } from './SupabaseApi.assignment.assessments';
import { recordSchoolVisit as recordFcTouchPointSchoolVisit } from '../../offline/fctouchpoints/fcTouchPointSchoolVisit';
import {
  getSchoolFieldCoordinators,
  updateSchoolFieldCoordinators,
} from './schoolFieldCoordinators';

export interface SupabaseApiSchoolVisits {
  [key: string]: unknown;
}

export class SupabaseApiSchoolVisits extends SupabaseApiAssignmentAssessments {
  async getSchoolFieldCoordinators(
    schoolId: string,
  ): Promise<TableTypes<'user'>[]> {
    if (!this.supabase) throw new Error('Supabase client not initialized');
    return getSchoolFieldCoordinators(this.supabase, schoolId);
  }

  async updateSchoolFieldCoordinators(
    schoolId: string,
    userIds: string[],
  ): Promise<void> {
    if (!this.supabase) throw new Error('Supabase client not initialized');
    const user = await ServiceConfig.getI().authHandler.getCurrentUser();
    if (!user) throw new Error('User not logged in');
    await updateSchoolFieldCoordinators(this.supabase, schoolId, userIds);
  }

  async updateSchoolLocation(
    schoolId: string,
    lat: number,
    lng: number,
  ): Promise<void> {
    const locationString = `https://www.google.com/maps?q=${lat},${lng}`;
    const updatedAt = new Date().toISOString();

    // Update directly in supabase
    await this.mutate(
      MUTATE_TYPES.UPDATE,
      TABLES.School,
      { location_link: locationString, updated_at: updatedAt },
      schoolId,
    );
  }

  async recordSchoolVisit(
    schoolId: string,
    lat: number,
    lng: number,
    action: SchoolVisitAction,
    visitType?: SchoolVisitType,
    distanceFromSchool?: number,
    numberOfParents?: number,
  ): Promise<TableTypes<'fc_school_visit'> | null> {
    return recordFcTouchPointSchoolVisit.call(
      this,
      schoolId,
      lat,
      lng,
      action,
      visitType,
      distanceFromSchool,
      numberOfParents,
    );
  }

  async getLastSchoolVisit(
    schoolId: string,
  ): Promise<TableTypes<'fc_school_visit'> | null> {
    try {
      const user = await ServiceConfig.getI().authHandler.getCurrentUser();
      if (!user) return null;

      const queuedSnapshot = await getQueuedVisitSnapshot(user.id, schoolId);
      if (queuedSnapshot) {
        return queuedSnapshot;
      }

      if (!this.supabase) return null;

      const { data, error } = await this.supabase
        .from(TABLES.FcSchoolVisit)
        .select('*')
        .eq('school_id', schoolId)
        .eq('user_id', user.id)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null;
        logger.error('SupabaseApi: Error getting last visit:', error);
        return null;
      }

      return data;
    } catch (e) {
      logger.error('SupabaseApi: getLastSchoolVisit exception:', e);
      return null;
    }
  }

  async updateSchoolProfile(
    school: TableTypes<'school'>,
    name: string,
    group1: string,
    group2: string,
    group3: string,
    image: File | null,
    group4?: string | null,
    program_id?: string | null,
    udise?: string | null,
    address?: string | null,
    language?: string | null,
    whatsappBotNumber?: string | null,
  ): Promise<TableTypes<'school'>> {
    if (!this.supabase) return {} as TableTypes<'school'>;
    // A school can retain a language that has since been soft-deleted. Only
    // validate a language when the operator is selecting a different one.
    if (
      language &&
      language !== school.language &&
      !(await this.getLanguageWithId(language))
    ) {
      throw new Error('Selected language is not available');
    }

    const result = image
      ? await this.addProfileImages(school.id, image, PROFILETYPE.SCHOOL)
      : school.image;
    // Profile editing must be a partial update. Sending a fully populated
    // school record here used to null fields that are not editable in this
    // flow, including academic_year.
    const updatedSchool = {
      name: name ?? school.name,
      group1: group1 ?? school.group1,
      group2: group2 ?? school.group2,
      group3: group3 ?? school.group3,
      image: result ?? school.image,
      group4: group4 ?? school.group4,
      program_id: program_id ?? school.program_id,
      udise: udise ?? school.udise,
      address: address ?? school.address,
      updated_at: new Date().toISOString(),
      language: language ?? school.language,
      whatsapp_bot_number:
        whatsappBotNumber === undefined
          ? school.whatsapp_bot_number
          : whatsappBotNumber,
    };

    const { error } = await this.supabase
      .from(TABLES.School)
      .update(updatedSchool)
      .eq('id', school.id)
      .select()
      .single();

    if (error) {
      logger.error('Error updating school profile:', error);
      throw error;
    }
    return { ...school, ...updatedSchool };
  }
}
