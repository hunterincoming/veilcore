// One line on every app page while a DNA mark's sequence file waits to be downloaded
// (veilcore/mark-files.ts), linking to the lab results page where it is offered. Off that page the
// lab could otherwise forget it, and the file is in this tab's memory only (review of #257, B1).
// Nothing is shown when no file is waiting, or on the lab results page itself.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Alert, Link } from '@mui/material';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { useT } from '../../i18n/app';
import { marksWaiting, useMarkFiles } from '../../veilcore/mark-files';

export const MarkFilesBar: React.FC = () => {
  const tr = useT();
  const waiting = marksWaiting(useMarkFiles());
  const { pathname } = useLocation();
  if (!waiting || pathname === '/lab/results') return null;
  return (
    // role="status", not MUI's default "alert": the bar mounts with every page, and a screen reader
    // should say it politely, not interrupt on each page change (review of #257, N4).
    <Alert severity="warning" variant="outlined" role="status" sx={{ mb: 2 }} data-mark-files-waiting={waiting}>
      <Link component={RouterLink} to="/lab/results" sx={{ fontWeight: 600 }}>
        {tr.tp('app.lr.tools.marksWaiting', waiting)}
      </Link>
    </Alert>
  );
};
