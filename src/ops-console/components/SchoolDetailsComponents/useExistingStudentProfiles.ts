import { useEffect, useState } from 'react';
import type {
  OpsStudentProfileMatch,
  OpsStudentProfileSearchResult,
} from '../../../services/api/serviceapi/ServiceApi.fieldActivities';
import { parseStudentProfileContact } from '../../utils/studentProfileContact';

export type ProfileSearchApi = {
  searchStudentProfilesByContact(
    contact: string,
    classId: string,
  ): Promise<OpsStudentProfileSearchResult>;
};

type UseExistingStudentProfilesParams = {
  api: ProfileSearchApi;
  classId: string;
  contact: string;
  contacts?: string[];
  open: boolean;
};

export type ExistingStudentProfilesState = {
  profiles: OpsStudentProfileMatch[];
  profileCount: number;
  isSearching: boolean;
  searchError: boolean;
  searchContact: string;
};

export const useExistingStudentProfiles = ({
  api,
  classId,
  contact,
  contacts,
  open,
}: UseExistingStudentProfilesParams): ExistingStudentProfilesState => {
  const [profiles, setProfiles] = useState<OpsStudentProfileMatch[]>([]);
  const [profileCount, setProfileCount] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const searchContacts = (contacts === undefined ? [contact] : contacts)
    .map((value) => parseStudentProfileContact(value)?.value ?? '')
    .filter(Boolean);
  const uniqueSearchContacts = Array.from(new Set(searchContacts));
  const searchContact = uniqueSearchContacts[0] ?? '';
  const searchContactsKey = uniqueSearchContacts.join('|');

  useEffect(() => {
    const contactsToSearch = searchContactsKey
      ? searchContactsKey.split('|')
      : [];
    if (!open || !classId || contactsToSearch.length === 0) {
      setProfiles([]);
      setProfileCount(0);
      setIsSearching(false);
      setSearchError(false);
      return;
    }

    let cancelled = false;
    setProfiles([]);
    setProfileCount(0);
    setIsSearching(true);
    setSearchError(false);
    const timeout = window.setTimeout(() => {
      void Promise.all(
        contactsToSearch.map((value) =>
          api.searchStudentProfilesByContact(value, classId),
        ),
      )
        .then((results) => {
          if (cancelled) return;
          const profileMap = new Map<string, OpsStudentProfileMatch>();
          results.forEach((result) => {
            result.profiles.forEach((profile) =>
              profileMap.set(profile.id, profile),
            );
          });
          setProfiles(Array.from(profileMap.values()));
          setProfileCount(
            Math.max(...results.map((result) => result.profileCount), 0),
          );
        })
        .catch(() => {
          if (!cancelled) {
            setProfiles([]);
            setProfileCount(0);
            setSearchError(true);
          }
        })
        .finally(() => {
          if (!cancelled) setIsSearching(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [api, classId, open, searchContactsKey]);

  return { profiles, profileCount, isSearching, searchError, searchContact };
};
