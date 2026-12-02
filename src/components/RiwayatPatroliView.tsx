import React, { useMemo, useState } from "react";

import {
  AlertCircle,
  CheckCircle2,
  Download,
  History,
  Loader2,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  usePatrolHistoryExportJob,
  usePatrolHistoryGroupedByUser,
} from "../hooks/schedule/usePatrolHistory";

import { format } from "date-fns";
import { id } from "date-fns/locale";
import { getPatrolHistoryGroupedByUser } from "../services/patrol/patrol-history.service";
import { getPhotoUrl } from "../utils/getPhoto";
import { DatePicker } from "./DatePicker";
import { PaginationComponent } from "./PaginationComponent";
interface RiwayatPatroliViewProps {
  selectedSite: string;
}

type PatrolHistoryResponse = Awaited<
  ReturnType<typeof getPatrolHistoryGroupedByUser>
>;

type PatrolGroup = PatrolHistoryResponse["data"][number];

type BasePatrolRecord = PatrolGroup["patrols"][number];

type AnswerEvaluation = {
  isSafe: boolean | null;
  status: "SAFE" | "UNSAFE" | "UNKNOWN";
  reason: string | null;
};

type AnswerSummary = {
  total: number;
  safe: number;
  unsafe: number;
  unknown: number;
};

type PatrolAnswer = BasePatrolRecord["answers"][number] & {
  evaluation?: AnswerEvaluation;
};

type PatrolRecord = Omit<BasePatrolRecord, "answers"> & {
  user: PatrolGroup["user"];
  answers: PatrolAnswer[];
  answerSummary?: AnswerSummary;
};

const formatDateTime = (value?: string | Date | null) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

const formatDuration = (
  startedAt?: string | Date | null,
  completedAt?: string | Date | null,
) => {
  if (!startedAt || !completedAt) return "-";

  const start = new Date(startedAt).getTime();
  const end = new Date(completedAt).getTime();

  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return "-";
  }

  const minutes = Math.floor((end - start) / 60000);

  if (minutes < 60) return `${minutes} menit`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return `${hours} jam ${remainingMinutes} menit`;
};

const getStatusLabel = (status?: string) => {
  const labels: Record<string, string> = {
    STARTED: "Dimulai",
    VALIDATED: "Tervalidasi",
    IN_PROGRESS: "Berlangsung",
    SUBMITTED: "Selesai",
    FAILED: "Gagal",
    CANCELLED: "Dibatalkan",
  };

  return labels[status ?? ""] ?? status ?? "-";
};

const getStatusBadge = (status?: string) => {
  switch (status) {
    case "SUBMITTED":
      return (
        <Badge
          variant="outline"
          className="border-emerald-200 bg-emerald-50 text-emerald-700"
        >
          <CheckCircle2 className="mr-1 size-3" />
          Selesai
        </Badge>
      );

    case "FAILED":
      return (
        <Badge
          variant="outline"
          className="border-rose-200 bg-rose-50 text-rose-700"
        >
          <AlertCircle className="mr-1 size-3" />
          Gagal
        </Badge>
      );

    case "CANCELLED":
      return (
        <Badge
          variant="outline"
          className="border-slate-200 bg-slate-50 text-slate-600"
        >
          Dibatalkan
        </Badge>
      );

    case "IN_PROGRESS":
      return (
        <Badge
          variant="outline"
          className="border-amber-200 bg-amber-50 text-amber-700"
        >
          Berlangsung
        </Badge>
      );

    default:
      return <Badge variant="outline">{getStatusLabel(status)}</Badge>;
  }
};

const getGpsBadge = (status?: string | null) => {
  if (status === "VALID") {
    return (
      <Badge
        variant="outline"
        className="border-emerald-200 bg-emerald-50 text-emerald-700"
      >
        Valid
      </Badge>
    );
  }

  if (status === "INVALID") {
    return (
      <Badge
        variant="outline"
        className="border-rose-200 bg-rose-50 text-rose-700"
      >
        Tidak Valid
      </Badge>
    );
  }

  return <Badge variant="outline">{status ?? "-"}</Badge>;
};

const getAnswerEvaluationBadge = (evaluation?: AnswerEvaluation) => {
  if (evaluation?.status === "UNSAFE") {
    return (
      <Badge className="border-rose-200 bg-rose-100 text-rose-700 hover:bg-rose-100">
        <AlertCircle className="mr-1 size-3" />
        Tidak Sesuai
      </Badge>
    );
  }

  if (evaluation?.status === "SAFE") {
    return (
      <Badge className="border-emerald-200 bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
        <CheckCircle2 className="mr-1 size-3" />
        Sesuai
      </Badge>
    );
  }

  return (
    <Badge className="border-amber-200 bg-amber-100 text-amber-700 hover:bg-amber-100">
      <AlertCircle className="mr-1 size-3" />
      Belum Dievaluasi
    </Badge>
  );
};

interface PhotoItem {
  id: string;
  fileUrl: string;
  fileName?: string | null;
}

interface PhotoGalleryProps {
  photos?: PhotoItem[];
  onPreview: (url: string, name: string) => void;
}

const PhotoGallery: React.FC<PhotoGalleryProps> = ({
  photos = [],
  onPreview,
}) => {
  if (photos.length === 0) {
    return <p className="text-sm text-muted-foreground">Tidak ada foto.</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {photos.map((photo) => {
        const imageUrl = getPhotoUrl(photo.fileUrl);
        const imageName = photo.fileName || "Foto";

        return (
          <button
            key={photo.id}
            type="button"
            onClick={() => onPreview(imageUrl, imageName)}
            className="group overflow-hidden rounded-lg border text-left"
          >
            <div className="aspect-square overflow-hidden bg-muted">
              <img
                src={imageUrl}
                alt={imageName}
                className="h-full w-full object-cover transition-transform group-hover:scale-105"
              />
            </div>

            <p className="truncate p-2 text-xs text-muted-foreground">
              {imageName}
            </p>
          </button>
        );
      })}
    </div>
  );
};

export const RiwayatPatroliView: React.FC<RiwayatPatroliViewProps> = ({
  selectedSite,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState("10");

  const [previewPhoto, setPreviewPhoto] = useState<{
    url: string;
    name: string;
  } | null>(null);

  const [selectedDetailLog, setSelectedDetailLog] =
    useState<PatrolRecord | null>(null);

  const [isExportDateDialogOpen, setIsExportDateDialogOpen] = useState(false);

  const [exportStartDate, setExportStartDate] = useState("");
  const [exportEndDate, setExportEndDate] = useState("");

  const queryParams = useMemo(
    () => ({
      page: currentPage,
      limit: Number(pageSize),

      ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),

      ...(selectedStatus !== "all"
        ? {
            status: selectedStatus as NonNullable<
              Parameters<typeof getPatrolHistoryGroupedByUser>[0]
            >["status"],
          }
        : {}),

      ...(startDate ? { startDate: format(startDate, "yyyy-MM-dd") } : {}),
      ...(endDate ? { endDate: format(endDate, "yyyy-MM-dd") } : {}),
    }),
    [currentPage, pageSize, searchQuery, selectedStatus, startDate, endDate],
  );

  const {
    data: patrolHistory,
    isLoading,
    isError,
    isFetching,
    error,
    refetch,
  } = usePatrolHistoryGroupedByUser(queryParams);
  const {
    runExport,
    job: exportJob,
    isExporting,
  } = usePatrolHistoryExportJob();

  const logs = useMemo<PatrolRecord[]>(() => {
    return (
      patrolHistory?.data?.flatMap((group) =>
        group.patrols.map((patrol) => ({
          ...patrol,
          user: group.user,
        })),
      ) ?? []
    );
  }, [patrolHistory]);

  const filteredLogs = useMemo(() => {
    if (selectedSite === "all") return logs;

    return logs.filter((log) => log.site?.id === selectedSite);
  }, [logs, selectedSite]);

  const totalItems = patrolHistory?.pagination?.total ?? 0;
  const totalPages = patrolHistory?.pagination?.totalPages ?? 1;

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedStatus("all");
    setStartDate(undefined);
    setEndDate(undefined);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleStatusChange = (value: string) => {
    setSelectedStatus(value);
    setCurrentPage(1);
  };

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;

    setCurrentPage(page);
  };

  const handlePageSizeChange = (value: string | null) => {
    if (!value) return;

    setPageSize(value);
    setCurrentPage(1);
  };

  const handleExportExcel = () => {
    if (isExporting) return;

    setExportStartDate("");
    setExportEndDate("");
    setIsExportDateDialogOpen(true);
  };

  const handleConfirmExport = async () => {
    if (isExporting) return;

    if (!exportStartDate || !exportEndDate) {
      alert("Silakan pilih tanggal mulai dan tanggal selesai.");
      return;
    }

    if (exportStartDate > exportEndDate) {
      alert("Tanggal mulai tidak boleh lebih besar dari tanggal selesai.");
      return;
    }

    try {
      const blob = await runExport({
        startDate: exportStartDate,
        endDate: exportEndDate,
        siteId: selectedSite,
      });

      if (!blob) return;

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;

      link.download = `Laporan-Patroli-${new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Makassar",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date())}.zip`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 1000);

      setIsExportDateDialogOpen(false);
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Gagal membuat laporan Excel. Silakan coba kembali.",
      );
    }
  };

  const getAnswerSummary = (log: PatrolRecord): AnswerSummary => {
    if (log.answerSummary) {
      return log.answerSummary;
    }

    const total = log.answers.length;

    const safe = log.answers.filter(
      (answer) => answer.evaluation?.status === "SAFE",
    ).length;

    const unsafe = log.answers.filter(
      (answer) => answer.evaluation?.status === "UNSAFE",
    ).length;

    const unknown = total - safe - unsafe;

    return {
      total,
      safe,
      unsafe,
      unknown,
    };
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Riwayat Patroli
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Arsip pelaksanaan patroli dan catatan audit keamanan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            disabled={isExporting || isLoading || totalItems === 0}
            className="h-9 gap-2 border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
          >
            {isExporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}

            {isExporting ? "Menyiapkan Excel..." : "Download Excel"}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-9 gap-2"
          >
            <RotateCcw
              className={`size-4 ${isFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      <div className="overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Data Riwayat Patroli
            </h2>

            <p className="mt-0.5 text-xs text-muted-foreground">
              Menampilkan {filteredLogs.length} data pada halaman ini dari{" "}
              {totalItems} catatan
            </p>
          </div>
        </div>

        <Separator />

        <div className="p-3 flex flex-col gap-3 bg-white ">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                value={searchQuery}
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder="Cari ID sesi, atau security..."
                className="pl-9"
              />
            </div>

            <Select
              value={selectedStatus}
              onValueChange={(value) => handleStatusChange(value ?? "all")}
            >
              <SelectTrigger className="w-full lg:w-[190px]">
                <SelectValue placeholder="Filter status">
                  {selectedStatus === "all" && "Semua Status"}
                  {selectedStatus === "SUBMITTED" && "Selesai"}
                  {selectedStatus === "FAILED" && "Gagal"}
                  {selectedStatus === "CANCELLED" && "Dibatalkan"}
                  {selectedStatus === "IN_PROGRESS" && "Berlangsung"}
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="SUBMITTED">Selesai</SelectItem>
                <SelectItem value="FAILED">Gagal</SelectItem>
                <SelectItem value="CANCELLED">Dibatalkan</SelectItem>
                <SelectItem value="IN_PROGRESS">Berlangsung</SelectItem>
              </SelectContent>
            </Select>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:w-auto">
              <div className="space-y-1.5">
                <DatePicker
                  value={startDate}
                  onChange={(date) => {
                    setStartDate(date);
                    setCurrentPage(1);

                    if (date && endDate && date > endDate) {
                      setEndDate(undefined);
                    }
                  }}
                  placeholder="Tanggal mulai"
                  className="w-full sm:w-[175px]"
                />
              </div>

              <div className="space-y-1.5">
                <DatePicker
                  value={endDate}
                  onChange={(date) => {
                    setEndDate(date);
                    setCurrentPage(1);
                  }}
                  placeholder="Tanggal selesai"
                  disabled={!startDate}
                  className="w-full sm:w-[175px]"
                />
              </div>
            </div>

            {(searchQuery ||
              selectedStatus !== "all" ||
              startDate ||
              endDate) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="shrink-0"
              >
                <RotateCcw className="mr-2 size-4" />
                Reset
              </Button>
            )}
          </div>

          {(startDate || endDate) && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>Periode:</span>

              <Badge variant="secondary" className="font-normal">
                {startDate
                  ? format(startDate, "dd MMM yyyy", { locale: id })
                  : "Awal"}
                {" - "}
                {endDate
                  ? format(endDate, "dd MMM yyyy", { locale: id })
                  : "Sekarang"}
              </Badge>
            </div>
          )}
        </div>

        <div className="my-2">
          <PaginationComponent
            totalItems={totalItems}
            startItem={
              totalItems === 0 ? 0 : (currentPage - 1) * Number(pageSize) + 1
            }
            endItem={Math.min(currentPage * Number(pageSize), totalItems)}
            pageSize={pageSize}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageSizeChange={handlePageSizeChange}
            onPageChange={handlePageChange}
          />
        </div>

        {isLoading ? (
          <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
            Memuat riwayat patroli...
          </div>
        ) : isError ? (
          <div className="flex h-40 flex-col items-center justify-center gap-3">
            <p className="text-sm text-rose-600">
              Gagal mengambil riwayat patroli.
            </p>

            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Coba Lagi
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50 hover:bg-slate-50">
                  <TableHead className="whitespace-nowrap">ID Sesi</TableHead>

                  <TableHead className="whitespace-nowrap">Site</TableHead>

                  <TableHead className="whitespace-nowrap">Security</TableHead>

                  <TableHead className="whitespace-nowrap">
                    Titik Patroli
                  </TableHead>

                  <TableHead className="whitespace-nowrap">
                    Waktu Mulai
                  </TableHead>

                  <TableHead className="whitespace-nowrap">Status</TableHead>

                  <TableHead className="whitespace-nowrap">
                    Tidak Sesuai
                  </TableHead>

                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="h-32 text-center text-muted-foreground"
                    >
                      Tidak ada riwayat patroli yang ditemukan.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLogs.map((log) => {
                    const summary = getAnswerSummary(log);

                    return (
                      <TableRow key={log.id}>
                        <TableCell className="whitespace-nowrap font-mono text-xs font-medium text-blue-700">
                          {log.reportNumber}
                        </TableCell>

                        <TableCell>
                          <div className="min-w-[150px]">
                            <p className="font-medium text-slate-900">
                              {log.site?.name ?? "-"}
                            </p>

                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {log.patrolPoint?.code ?? "-"}
                            </p>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="whitespace-nowrap">
                            <p className="font-medium text-slate-900">
                              {log.user?.fullName ?? "-"}
                            </p>

                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {log.user?.employeeNumber ?? "-"}
                            </p>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="min-w-[140px]">
                            <p className="font-medium text-slate-900">
                              {log.patrolPoint?.name ?? "-"}
                            </p>

                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {log.patrolPoint?.code ?? "-"}
                            </p>
                          </div>
                        </TableCell>

                        <TableCell className="whitespace-nowrap">
                          <p className="font-medium text-slate-900">
                            {formatDateTime(log.startedAt)}
                          </p>

                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Durasi:{" "}
                            {formatDuration(log.startedAt, log.completedAt)}
                          </p>
                        </TableCell>

                        <TableCell>{getStatusBadge(log.status)}</TableCell>

                        <TableCell>
                          {summary.unsafe > 0 ? (
                            <Badge className="border-rose-200 bg-rose-100 text-rose-700 hover:bg-rose-100">
                              <AlertCircle className="mr-1 size-3" />
                              {summary.unsafe} jawaban
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-emerald-200 bg-emerald-50 text-emerald-700"
                            >
                              <CheckCircle2 className="mr-1 size-3" />0
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedDetailLog(log)}
                          >
                            Detail
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <Dialog
        open={isExportDateDialogOpen}
        onOpenChange={(open) => {
          if (!isExporting) {
            setIsExportDateDialogOpen(open);
          }
        }}
      >
        <DialogContent className="rounded sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Download className="size-5 text-emerald-600" />
              Export Riwayat Patroli
            </DialogTitle>

            <DialogDescription>
              Pilih periode tanggal pelaksanaan patroli yang ingin dimasukkan ke
              dalam laporan Excel.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label
                htmlFor="export-start-date"
                className="text-sm font-medium text-slate-700"
              >
                Tanggal Mulai
              </label>

              <Input
                id="export-start-date"
                type="date"
                value={exportStartDate}
                max={exportEndDate || undefined}
                onChange={(event) => setExportStartDate(event.target.value)}
                disabled={isExporting}
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="export-end-date"
                className="text-sm font-medium text-slate-700"
              >
                Tanggal Selesai
              </label>

              <Input
                id="export-end-date"
                type="date"
                value={exportEndDate}
                min={exportStartDate || undefined}
                onChange={(event) => setExportEndDate(event.target.value)}
                disabled={isExporting}
              />
            </div>

            <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
              <p className="text-xs leading-relaxed text-blue-700">
                Filter berdasarkan waktu mulai patroli (WITA). Semua data
                jawaban, foto, dan temuan dari sesi patroli dalam periode
                tersebut akan ikut diekspor.
              </p>
            </div>

            {isExporting && (
              <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3">
                <p className="text-xs font-medium text-emerald-700">
                  {exportJob?.stage ?? "Memulai export"}
                </p>

                {exportJob && exportJob.totalPhotos > 0 && (
                  <>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-emerald-100">
                      <div
                        className="h-full bg-emerald-600 transition-all"
                        style={{
                          width: `${Math.round(
                            (exportJob.processedPhotos /
                              exportJob.totalPhotos) *
                              100,
                          )}%`,
                        }}
                      />
                    </div>

                    <p className="mt-1 text-xs text-emerald-700">
                      Foto {exportJob.processedPhotos} dari{" "}
                      {exportJob.totalPhotos}
                    </p>
                  </>
                )}

                <p className="mt-2 text-xs text-emerald-700">
                  Proses ini bisa memakan waktu beberapa menit. Jangan tutup
                  halaman ini.
                </p>
              </div>
            )}

            {exportStartDate && exportEndDate && (
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-muted-foreground">Periode laporan</p>

                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {new Intl.DateTimeFormat("id-ID", {
                    dateStyle: "long",
                    timeZone: "Asia/Makassar",
                  }).format(new Date(`${exportStartDate}T12:00:00+08:00`))}

                  {" - "}

                  {new Intl.DateTimeFormat("id-ID", {
                    dateStyle: "long",
                    timeZone: "Asia/Makassar",
                  }).format(new Date(`${exportEndDate}T12:00:00+08:00`))}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsExportDateDialogOpen(false)}
              disabled={isExporting}
            >
              Batal
            </Button>

            <Button
              type="button"
              onClick={handleConfirmExport}
              disabled={
                isExporting ||
                !exportStartDate ||
                !exportEndDate ||
                exportStartDate > exportEndDate
              }
              className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {isExporting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}

              {isExporting ? "Menyiapkan Excel..." : "Download Excel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!selectedDetailLog}
        onOpenChange={(open) => {
          if (!open) setSelectedDetailLog(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded sm:max-w-2xl">
          {selectedDetailLog && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <History className="size-5 text-blue-600" />
                  Detail Riwayat Patroli
                </DialogTitle>

                <DialogDescription>
                  Informasi lengkap sesi {selectedDetailLog.reportNumber}.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-x-4 gap-y-4 border p-4">
                  <div>
                    <p className="text-xs text-muted-foreground">ID Sesi</p>

                    <p className="mt-1 break-all font-mono text-sm font-medium text-slate-900">
                      {selectedDetailLog.reportNumber}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">Status</p>

                    <div className="mt-1">
                      {getStatusBadge(selectedDetailLog.status)}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">Site</p>

                    <p className="mt-1 font-medium text-slate-900">
                      {selectedDetailLog.site?.name ?? "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">Security</p>

                    <p className="mt-1 font-medium text-slate-900">
                      {selectedDetailLog.user?.fullName ?? "-"}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      {selectedDetailLog.user?.employeeNumber ?? "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Titik Patroli
                    </p>

                    <p className="mt-1 font-medium text-slate-900">
                      {selectedDetailLog.patrolPoint?.name ?? "-"}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      {selectedDetailLog.patrolPoint?.code ?? "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Urutan Titik
                    </p>

                    <p className="mt-1 font-medium text-slate-900">
                      {selectedDetailLog.checkpoint?.sequence ?? "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">Waktu Mulai</p>

                    <p className="mt-1 font-medium text-slate-900">
                      {formatDateTime(selectedDetailLog.startedAt)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Waktu Selesai
                    </p>

                    <p className="mt-1 font-medium text-slate-900">
                      {formatDateTime(selectedDetailLog.completedAt)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">Durasi</p>

                    <p className="mt-1 font-medium text-slate-900">
                      {formatDuration(
                        selectedDetailLog.startedAt,
                        selectedDetailLog.completedAt,
                      )}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Status Checkpoint
                    </p>

                    <p className="mt-1 font-medium text-slate-900">
                      {selectedDetailLog.checkpoint?.status ?? "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Validasi GPS
                    </p>

                    <div className="mt-1">
                      {getGpsBadge(selectedDetailLog.gpsValidationStatus)}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Validasi NFC
                    </p>

                    <p className="mt-1 font-medium text-slate-900">
                      {selectedDetailLog.nfcValidationStatus ?? "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">Akurasi GPS</p>

                    <p className="mt-1 font-medium text-slate-900">
                      {selectedDetailLog.gpsAccuracy != null
                        ? `${selectedDetailLog.gpsAccuracy} meter`
                        : "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Jarak dari Titik
                    </p>

                    <p className="mt-1 font-medium text-slate-900">
                      {selectedDetailLog.distanceFromPoint != null
                        ? `${selectedDetailLog.distanceFromPoint} meter`
                        : "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">NFC Bypass</p>

                    <p className="mt-1 font-medium text-slate-900">
                      {selectedDetailLog.nfcBypass ? "Ya" : "Tidak"}
                    </p>
                  </div>

                  {selectedDetailLog.nfcBypass && (
                    <>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Alasan NFC Bypass
                        </p>

                        <p className="mt-1 font-medium text-slate-900">
                          {selectedDetailLog.nfcBypassReason ?? "-"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-muted-foreground">
                          Catatan NFC Bypass
                        </p>

                        <p className="mt-1 font-medium text-slate-900">
                          {selectedDetailLog.nfcBypassNote ?? "-"}
                        </p>
                      </div>
                    </>
                  )}
                </div>

                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Jawaban Pertanyaan
                    </h3>

                    <Badge variant="outline">
                      {getAnswerSummary(selectedDetailLog).total} Jawaban
                    </Badge>
                  </div>

                  {selectedDetailLog.answers.length === 0 ? (
                    <div className="border bg-slate-50 p-3 text-sm text-muted-foreground">
                      Tidak ada jawaban.
                    </div>
                  ) : (
                    <>
                      {(() => {
                        const summary = getAnswerSummary(selectedDetailLog);

                        return (
                          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <div className="rounded-lg border bg-slate-50 p-3">
                              <p className="text-xs text-muted-foreground">
                                Total Jawaban
                              </p>

                              <p className="mt-1 text-xl font-bold text-slate-900">
                                {summary.total}
                              </p>
                            </div>

                            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                              <p className="text-xs text-emerald-700">Sesuai</p>

                              <p className="mt-1 text-xl font-bold text-emerald-700">
                                {summary.safe}
                              </p>
                            </div>

                            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
                              <p className="text-xs text-rose-700">
                                Tidak Sesuai
                              </p>

                              <p className="mt-1 text-xl font-bold text-rose-700">
                                {summary.unsafe}
                              </p>
                            </div>

                            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                              <p className="text-xs text-amber-700">
                                Belum Dievaluasi
                              </p>

                              <p className="mt-1 text-xl font-bold text-amber-700">
                                {summary.unknown}
                              </p>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="space-y-3">
                        {selectedDetailLog.answers.map((answer, index) => {
                          const evaluation = answer.evaluation;

                          const isUnsafe = evaluation?.status === "UNSAFE";

                          const isSafe = evaluation?.status === "SAFE";

                          const isUnknown =
                            !evaluation || evaluation.status === "UNKNOWN";

                          return (
                            <div
                              key={answer.id}
                              className={`rounded-lg border p-3 ${
                                isUnsafe
                                  ? "border-rose-300 bg-rose-50/40"
                                  : "border-slate-200 bg-white"
                              }`}
                            >
                              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                                <div className="flex gap-2">
                                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                                    {index + 1}
                                  </span>

                                  <p className="text-sm font-medium text-slate-900">
                                    {answer.questionTextSnapshot}
                                  </p>
                                </div>

                                <div className="shrink-0">
                                  {getAnswerEvaluationBadge(evaluation)}
                                </div>
                              </div>

                              <div className="ml-8 mt-3">
                                <p className="text-xs text-muted-foreground">
                                  Jawaban Petugas
                                </p>

                                <p
                                  className={`mt-1 text-sm font-semibold ${
                                    isUnsafe
                                      ? "text-rose-700"
                                      : isSafe
                                        ? "text-emerald-700"
                                        : "text-slate-700"
                                  }`}
                                >
                                  {answer.answerLabelSnapshot ??
                                    answer.answerValue ??
                                    "-"}
                                </p>

                                {isUnsafe && evaluation?.reason && (
                                  <div className="mt-3 flex gap-2 rounded-md border border-rose-200 bg-rose-100/70 p-3">
                                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />

                                    <div>
                                      <p className="text-xs font-semibold text-rose-700">
                                        Alasan Tidak Sesuai
                                      </p>

                                      <p className="mt-1 text-sm text-rose-700">
                                        {evaluation.reason}
                                      </p>
                                    </div>
                                  </div>
                                )}

                                {isUnknown && (
                                  <p className="mt-2 text-xs text-amber-700">
                                    Jawaban ini belum memiliki hasil evaluasi
                                    otomatis.
                                  </p>
                                )}

                                <div className="mt-3">
                                  <p className="mb-2 text-xs font-medium text-slate-700">
                                    Foto Jawaban
                                  </p>

                                  <PhotoGallery
                                    photos={answer.photos}
                                    onPreview={(url, name) =>
                                      setPreviewPhoto({
                                        url,
                                        name,
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-semibold text-slate-900">
                    Temuan Patroli
                  </h3>

                  {selectedDetailLog.findings.length === 0 ? (
                    <div className="border bg-slate-50 p-3 text-sm text-muted-foreground">
                      Tidak ada temuan pada sesi patroli ini.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {selectedDetailLog.findings.map((finding) => (
                        <div key={finding.id} className="border p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-slate-900">
                              {finding.title}
                            </p>

                            <Badge variant="outline">{finding.status}</Badge>
                          </div>

                          <p className="mt-2 text-sm text-muted-foreground">
                            {finding.description}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span>Severity: {finding.severity}</span>

                            {finding.resolvedAt && (
                              <span>
                                · Diselesaikan:{" "}
                                {formatDateTime(finding.resolvedAt)}
                              </span>
                            )}
                          </div>

                          {finding.resolutionNote && (
                            <p className="mt-2 border-l-2 border-emerald-500 pl-3 text-sm text-slate-700">
                              {finding.resolutionNote}
                            </p>
                          )}

                          <div className="mt-3">
                            <p className="mb-2 text-xs font-medium text-slate-700">
                              Foto Temuan
                            </p>

                            <PhotoGallery
                              photos={finding.photos}
                              onPreview={(url, name) =>
                                setPreviewPhoto({
                                  url,
                                  name,
                                })
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border p-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="size-5 text-emerald-600" />

                    <div>
                      <p className="text-xs text-muted-foreground">
                        Validasi Pelaksanaan
                      </p>

                      <p className="mt-0.5 text-sm font-medium text-slate-900">
                        GPS dan NFC tercatat pada sesi patroli.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setSelectedDetailLog(null)}
                >
                  Tutup
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!previewPhoto}
        onOpenChange={(open) => {
          if (!open) setPreviewPhoto(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto rounded">
          <DialogHeader>
            <DialogTitle>Preview Foto</DialogTitle>

            <DialogDescription>{previewPhoto?.name}</DialogDescription>
          </DialogHeader>

          {previewPhoto && (
            <div className="flex max-h-[70vh] items-center justify-center overflow-hidden bg-slate-100">
              <img
                src={previewPhoto.url}
                alt={previewPhoto.name}
                className="max-h-[65vh] max-w-full object-contain"
              />
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewPhoto(null)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
