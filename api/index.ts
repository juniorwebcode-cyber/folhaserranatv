import express from 'express';
import apiRouter from '../server/apiRouter';

const app = express();
app.set('trust proxy', 1);

app.use((req, _res, next) => {
  const route = req.query.route;
  if (route === 'sitemap') {
    req.url = '/api/sitemap';
  } else if (route === 'robots') {
    req.url = '/api/robots';
  }
  next();
});

app.use('/api', apiRouter);
app.use('/', apiRouter);

export default app;
