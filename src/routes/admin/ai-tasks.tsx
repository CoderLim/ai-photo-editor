import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { Eye } from 'lucide-react';

import { tDynamic } from '@/core/i18n/dynamic';
import { apiGet, type PageResult } from '@/lib/api-client';
import { formatDateTime } from '@/lib/time';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { DataTable, type Column } from '@/components/data-table';
import { ImageLightbox } from '@/components/image-lightbox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { UserCell } from '@/components/user-cell';

type TaskStatus = 'pending' | 'processing' | 'success' | 'failed' | 'canceled';
type Tab = 'all' | TaskStatus;

interface AiTaskRow {
  id: string;
  userId: string;
  userEmail: string | null;
  userName: string | null;
  userImage: string | null;
  mediaType: string;
  provider: string;
  model: string;
  modelName?: string | null;
  prompt: string;
  status: TaskStatus;
  costCredits: number;
  tool: string | null;
  quality: string | null;
  imageSize: string | null;
  resolution: string | null;
  mode: string | null;
  maskUrl: string | null;
  imageUrls: string[];
  originalUrl: string | null;
  resultUrls: string[];
  resultUrl: string | null;
  errorMessage: string | null;
  taskId: string | null;
  createdAt: string;
  updatedAt: string;
}

const PAGE_SIZE = 20;
const TABS: Tab[] = [
  'all',
  'pending',
  'processing',
  'success',
  'failed',
  'canceled',
];

const STATUS_BADGE: Record<
  TaskStatus,
  'default' | 'secondary' | 'outline' | 'destructive'
> = {
  pending: 'secondary',
  processing: 'default',
  success: 'outline',
  failed: 'destructive',
  canceled: 'secondary',
};

const STICKY_ACTION_CLASS =
  'sticky right-0 z-10 bg-card shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.25)] group-hover:bg-muted/50';

function StatusBadge({ task }: { task: AiTaskRow }) {
  const badge = (
    <Badge variant={STATUS_BADGE[task.status] ?? 'secondary'}>
      {tDynamic(`admin.ai_tasks.status_${task.status}`)}
    </Badge>
  );
  if (task.status !== 'failed') return badge;
  const message =
    task.errorMessage?.trim() || m['admin.ai_tasks.error_unknown']();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={m['admin.ai_tasks.error_label']()}
            className="inline-flex cursor-default"
          />
        }
      >
        {badge}
      </TooltipTrigger>
      <TooltipContent className="block max-w-sm break-words whitespace-pre-wrap">
        {message}
      </TooltipContent>
    </Tooltip>
  );
}

function Thumb({
  src,
  alt,
  className,
  fit = 'cover',
}: {
  src: string | null;
  alt: string;
  className?: string;
  /** Table thumbs crop to fill; detail preview must show the full image. */
  fit?: 'cover' | 'contain';
}) {
  if (!src) {
    return (
      <div
        className={cn(
          'bg-muted text-muted-foreground flex items-center justify-center rounded-md text-xs',
          className
        )}
      >
        —
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={cn(
        'border-border rounded-md border',
        fit === 'contain' ? 'object-contain' : 'object-cover',
        className
      )}
    />
  );
}

function DetailField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className="text-muted-foreground">{label}: </span>
      {children}
    </div>
  );
}

function AiTasksPage() {
  const initialSearch = Route.useSearch().search ?? '';
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<Tab>('all');
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [active, setActive] = useState<AiTaskRow | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(
    null
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [tab, debouncedSearch]);

  const query = useQuery({
    queryKey: ['admin-ai-tasks', page, tab, debouncedSearch],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (tab !== 'all') params.set('status', tab);
      if (debouncedSearch) params.set('search', debouncedSearch);
      return apiGet<PageResult<AiTaskRow>>(`/api/admin/ai-tasks?${params}`);
    },
    placeholderData: keepPreviousData,
  });

  const tasks = query.data?.items ?? [];
  const total = query.data?.total ?? 0;

  const columns: Column<AiTaskRow>[] = [
    {
      header: m['admin.ai_tasks.preview'](),
      cell: (t) =>
        t.resultUrl ? (
          <button
            type="button"
            onClick={() =>
              setLightbox({
                src: t.resultUrl!,
                alt: m['admin.ai_tasks.result'](),
              })
            }
            className="block"
            aria-label={m['admin.ai_tasks.preview_fullscreen']()}
          >
            <Thumb src={t.resultUrl} alt="" className="size-10" />
          </button>
        ) : (
          <Thumb src={null} alt="" className="size-10" />
        ),
    },
    {
      header: m['admin.ai_tasks.user'](),
      className: 'max-w-[200px] overflow-hidden',
      cell: (t) => (
        <div className="max-w-[200px]">
          <UserCell
            userId={t.userId}
            name={t.userName}
            email={t.userEmail}
            image={t.userImage}
          />
        </div>
      ),
    },
    {
      header: m['admin.ai_tasks.status'](),
      cell: (t) => <StatusBadge task={t} />,
    },
    {
      header: m['admin.ai_tasks.tool'](),
      cell: (t) => t.tool || '—',
    },
    {
      header: m['admin.ai_tasks.credits'](),
      cell: (t) => t.costCredits,
    },
    {
      header: m['admin.ai_tasks.model'](),
      cell: (t) => (
        <span className="text-sm font-medium break-words" title={t.model}>
          {t.modelName || t.model || '—'}
        </span>
      ),
    },
    {
      header: m['admin.ai_tasks.provider'](),
      cell: (t) => (
        <span className="text-muted-foreground text-xs">
          {t.provider}
          {t.quality ? ` · ${t.quality}` : ''}
        </span>
      ),
    },
    {
      header: m['admin.ai_tasks.created_at'](),
      cell: (t) => (
        <span className="text-muted-foreground text-sm">
          {formatDateTime(t.createdAt)}
        </span>
      ),
    },
    {
      header: m['admin.ai_tasks.actions_col'](),
      className: cn('w-[88px]', STICKY_ACTION_CLASS),
      cell: (t) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setActive(t)}
        >
          <Eye className="size-3.5" />
          {m['admin.ai_tasks.view']()}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">{m['admin.ai_tasks.title']()}</h1>
        <p className="text-muted-foreground">
          {m['admin.ai_tasks.description']()}
        </p>
      </div>

      <div className="border-border flex gap-1 overflow-x-auto overflow-y-hidden border-b">
        {TABS.map((tb) => (
          <button
            key={tb}
            onClick={() => setTab(tb)}
            className={cn(
              '-mb-px border-b-2 px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors',
              tab === tb
                ? 'border-primary text-foreground'
                : 'text-muted-foreground hover:text-foreground border-transparent'
            )}
          >
            {tDynamic(`admin.ai_tasks.tab_${tb}`)}
          </button>
        ))}
      </div>

      <Card>
        <CardContent>
          <DataTable
            columns={columns}
            data={tasks}
            total={total}
            page={page}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            rowKey={(t) => t.id}
            emptyText={m['admin.ai_tasks.no_tasks']()}
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={m['admin.ai_tasks.search_placeholder']()}
            onRefresh={() => query.refetch()}
            loading={query.isFetching || query.isPending}
          />
        </CardContent>
      </Card>

      <Dialog open={!!active} onOpenChange={(open) => !open && setActive(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          {active && (
            <>
              <DialogHeader>
                <DialogTitle>{m['admin.ai_tasks.detail_title']()}</DialogTitle>
                <DialogDescription className="font-mono text-xs">
                  {active.id}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-5">
                <div>
                  <p className="text-muted-foreground mb-2 text-xs font-medium uppercase">
                    {m['admin.ai_tasks.inputs']()}
                  </p>
                  {active.imageUrls.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {active.imageUrls.map((url) => (
                        <button
                          key={url}
                          type="button"
                          onClick={() =>
                            setLightbox({
                              src: url,
                              alt: m['admin.ai_tasks.original'](),
                            })
                          }
                          className="block"
                        >
                          <Thumb
                            src={url}
                            alt={m['admin.ai_tasks.original']()}
                            fit="contain"
                            className="bg-muted aspect-square w-full"
                          />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-sm">
                      {m['admin.ai_tasks.no_inputs']()}
                    </p>
                  )}
                </div>

                {active.maskUrl && (
                  <div>
                    <p className="text-muted-foreground mb-2 text-xs font-medium uppercase">
                      {m['admin.ai_tasks.mask']()}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          src: active.maskUrl!,
                          alt: m['admin.ai_tasks.mask'](),
                        })
                      }
                      className="block max-w-xs"
                    >
                      <Thumb
                        src={active.maskUrl}
                        alt={m['admin.ai_tasks.mask']()}
                        fit="contain"
                        className="bg-muted aspect-square w-full"
                      />
                    </button>
                  </div>
                )}

                <div>
                  <p className="text-muted-foreground mb-1 text-xs font-medium uppercase">
                    {m['admin.ai_tasks.prompt']()}
                  </p>
                  <p className="bg-muted rounded-md p-3 text-sm whitespace-pre-wrap">
                    {active.prompt || '—'}
                  </p>
                </div>

                <div>
                  <p className="text-muted-foreground mb-2 text-xs font-medium uppercase">
                    {m['admin.ai_tasks.params']()}
                  </p>
                  <div className="grid gap-2 text-sm sm:grid-cols-2">
                    <DetailField label={m['admin.ai_tasks.user']()}>
                      {active.userEmail || active.userName || active.userId}
                    </DetailField>
                    <DetailField label={m['admin.ai_tasks.status']()}>
                      {tDynamic(`admin.ai_tasks.status_${active.status}`)}
                    </DetailField>
                    <DetailField label={m['admin.ai_tasks.tool']()}>
                      {active.tool || '—'}
                    </DetailField>
                    <DetailField label={m['admin.ai_tasks.credits']()}>
                      {active.costCredits}
                    </DetailField>
                    <DetailField label={m['admin.ai_tasks.provider']()}>
                      {active.provider}
                    </DetailField>
                    <DetailField label={m['admin.ai_tasks.model']()}>
                      <span>{active.modelName || active.model}</span>
                      {active.modelName &&
                        active.modelName !== active.model && (
                          <span className="text-muted-foreground block text-xs break-all">
                            {active.model}
                          </span>
                        )}
                    </DetailField>
                    <DetailField label={m['admin.ai_tasks.quality']()}>
                      {active.quality || '—'}
                    </DetailField>
                    <DetailField label={m['admin.ai_tasks.image_size']()}>
                      {active.imageSize || '—'}
                    </DetailField>
                    <DetailField label={m['admin.ai_tasks.resolution']()}>
                      {active.resolution || '—'}
                    </DetailField>
                    <DetailField label={m['admin.ai_tasks.mode']()}>
                      {active.mode || '—'}
                    </DetailField>
                    <DetailField label={m['admin.ai_tasks.created_at']()}>
                      {formatDateTime(active.createdAt)}
                    </DetailField>
                  </div>
                </div>

                <div>
                  <p className="text-muted-foreground mb-2 text-xs font-medium uppercase">
                    {m['admin.ai_tasks.result']()}
                  </p>
                  {active.resultUrls.length > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {active.resultUrls.map((url) => (
                        <button
                          key={url}
                          type="button"
                          onClick={() =>
                            setLightbox({
                              src: url,
                              alt: m['admin.ai_tasks.result'](),
                            })
                          }
                          className="block"
                        >
                          <Thumb
                            src={url}
                            alt={m['admin.ai_tasks.result']()}
                            fit="contain"
                            className="bg-muted max-h-[min(50vh,420px)] w-full"
                          />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-sm">
                      {m['admin.ai_tasks.no_result']()}
                    </p>
                  )}
                </div>

                {active.status === 'failed' && (
                  <div>
                    <p className="text-muted-foreground mb-1 text-xs font-medium uppercase">
                      {m['admin.ai_tasks.error_label']()}
                    </p>
                    <p className="bg-muted rounded-md p-3 text-sm break-words whitespace-pre-wrap">
                      {active.errorMessage?.trim() ||
                        m['admin.ai_tasks.error_unknown']()}
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {lightbox ? (
        <ImageLightbox
          src={lightbox.src}
          alt={lightbox.alt}
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </div>
  );
}

export const Route = createFileRoute('/admin/ai-tasks')({
  validateSearch: (search: Record<string, unknown>): { search?: string } =>
    typeof search.search === 'string' && search.search
      ? { search: search.search }
      : {},
  component: AiTasksPage,
});
