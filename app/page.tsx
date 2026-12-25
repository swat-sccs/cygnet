import { Suspense } from 'react';
import SearchBar from '@/components/searchbar';
import PageBody from '@/components/pagebody';
import SignIn from '@/components/signin';
import { canViewDirectory } from '@/lib/access';

type SearchParams = Promise<{
    query?: string | string[];
    filters?: string | string[];
}>

/** A link can repeat a parameter ("?query=a&query=b"); use the first one, like the search box. */
const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value);

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
    if (!(await canViewDirectory())) {
        return <SignIn />;
    }

    const { query, filters } = await searchParams;

    return (
        <div className="px-4 flex flex-col flex-grow">
            <Suspense>
                <SearchBar />
            </Suspense>
            <Suspense>
                <PageBody searchParams={{ query: first(query), filters: first(filters) }} />
            </Suspense>
        </div>
    );
}
