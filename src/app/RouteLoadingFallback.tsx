import { useLocation } from 'react-router-dom';
import Loading from '../components/Loading';

export type RouteLocation = ReturnType<typeof useLocation>;

export const RouteLoadingFallback = () => <Loading isLoading />;
