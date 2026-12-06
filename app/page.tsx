import { Suspense } from 'react';
import SearchBar from '@/components/searchbar';
import PageBody from '@/components/pagebody';
import SignIn from '@/components/signin';
import { canViewDirectory } from '@/lib/access';

type SearchParams = Promise<{
    query?: string;
    filters?: string;
}>

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
    if (!(await canViewDirectory())) {
        return <SignIn />;
    }

    return (
        <div className="px-4 flex flex-col flex-grow">
            <Suspense>
                <SearchBar />
            </Suspense>
            <Suspense>
                <PageBody searchParams={await searchParams} />
            </Suspense>
        </div>
    );
}
