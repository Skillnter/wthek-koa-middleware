// Koa 3 is installed under the "koa3" alias; for these tests its API matches
// the "koa" typings.
declare module "koa3" {
  import Koa from "koa";
  export default Koa;
}
