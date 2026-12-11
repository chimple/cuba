import {
  MUTATE_TYPES,
  PROFILETYPE,
  SCHOOL,
  SchoolVisitAction,
  SchoolVisitType,
  TABLES,
  TableTypes,
} from '../../../common/constants';
import logger from '../../../utility/logger';
import { ServiceConfig } from '../../ServiceConfig';
import { SqliteApiResultsProgress } from './SqliteApi.results.progress';

export class SqliteApiSchoolVisits extends SqliteApiResultsProgress {
  [key: string]: any;
  async getSchoolFieldCoordinators(
    schoolId: string,
  ): Promise<TableTypes<'user'>[]> {
    return this._serverApi.getSchoolFieldCoordinators(schoolId);
  }

  async updateSchoolFieldCoordinators(
    schoolId: string,
    userIds: string[],
  ): Promise<void> {
    return this._serverApi.updateSchoolFieldCoordinators(schoolId, userIds);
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
    try {
      return await this._serverApi.recordSchoolVisit(
        schoolId,
        lat,
        lng,
        action,
        visitType,
        distanceFromSchool,
        numberOfParents,
      );
    } catch (error) {
      logger.error('❌ Error recording school visit:', error);
      return null;
    }
  }

  async getLastSchoolVisit(
    schoolId: string,
  ): Promise<TableTypes<'fc_school_visit'> | null> {
    if (this._serverApi) {
      return this._serverApi.getLastSchoolVisit(schoolId);
    }
    return Promise.resolve(null);
  }

  async updateSchoolProfile(
    school: TableTypes<'school'>,
    name: string,
    group1: string,
    group2: string,
    group3: string,
    image: File | null,
    group4: string | null,
    program_id: string | null,
    udise: string | null,
    address: string | null,
    language?: string | null,
    whatsappBotNumber?: string | null,
  ): Promise<TableTypes<'school'>> {
    const _currentUser =
      await ServiceConfig.getI().authHandler.getCurrentUser();
    if (!_currentUser) throw 'User is not Logged in';
    if (language && !(await this.getLanguageWithId(language))) {
      throw new Error('Selected language is not available');
    }

    const result = image
      ? await this.addProfileImages(school.id, image, PROFILETYPE.SCHOOL)
      : school.image;

    // Keep the local row and its synchronization payload limited to fields
    // editable by this screen. In particular, academic_year belongs to a
    // separate workflow and must not be cleared by a profile save.
    const updatedSchool = {
      name: name ?? school.name,
      group1: group1 ?? school.group1,
      group2: group2 ?? school.group2,
      group3: group3 ?? school.group3,
      image: result ?? school.image,
      group4: group4 ?? school.group4,
      updated_at: new Date().toISOString(),
      created_at: school.created_at,
      id: school.id,
      is_deleted: false,
      program_id: program_id ?? school.program_id,
      udise: udise ?? school.udise,
      address: address ?? school.address,
      language: language ?? school.language,
      whatsapp_bot_number:
        whatsappBotNumber === undefined
          ? school.whatsapp_bot_number
          : whatsappBotNumber,
    };
    const updatedSchoolQuery = `
    UPDATE school
    SET name = ?, group1 = ?, group2 = ?, group3 = ?, group4 = ?, image = ?,
        program_id = ?, udise = ?, address = ?, language = ?, whatsapp_bot_number = ?, updated_at = ?
    WHERE id = ?;
    `;

    await this.executeQuery(updatedSchoolQuery, [
      updatedSchool.name,
      updatedSchool.group1,
      updatedSchool.group2,
      updatedSchool.group3,
      updatedSchool.group4,
      updatedSchool.image,
      updatedSchool.program_id,
      updatedSchool.udise,
      updatedSchool.address,
      updatedSchool.language,
      updatedSchool.whatsapp_bot_number,
      updatedSchool.updated_at,
      school.id,
    ]);

    this.updatePushChanges(TABLES.School, MUTATE_TYPES.UPDATE, updatedSchool);

    return { ...school, ...updatedSchool };
  }

  async updateSchoolLocation(
    schoolId: string,
    lat: number,
    lng: number,
  ): Promise<void> {
    const _currentUser =
      await ServiceConfig.getI().authHandler.getCurrentUser();
    if (!_currentUser) throw 'User is not Logged in';

    const locationString = `https://www.google.com/maps?q=${lat},${lng}`;
    const query = `UPDATE school SET location_link = ?, updated_at = ? WHERE id = ?`;
    const updatedAt = new Date().toISOString();

    await this.executeQuery(query, [locationString, updatedAt, schoolId]);

    const school = await this.getSchoolById(schoolId);
    if (school) {
      this.updatePushChanges(TABLES.School, MUTATE_TYPES.UPDATE, school);
    }
  }
}
