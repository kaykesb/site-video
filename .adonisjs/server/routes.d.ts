import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'home': { paramsTuple?: []; params?: {} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'new_account.store': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'inicio': { paramsTuple?: []; params?: {} }
    'search': { paramsTuple?: []; params?: {} }
    'profile': { paramsTuple?: []; params?: {} }
    'profile.public': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.edit': { paramsTuple?: []; params?: {} }
    'profile.update': { paramsTuple?: []; params?: {} }
    'profile.destroy': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'videos.create': { paramsTuple?: []; params?: {} }
    'videos.media': { paramsTuple: [ParamValue,ParamValue]; params: {'folder': ParamValue,'filename': ParamValue} }
    'videos.store': { paramsTuple?: []; params?: {} }
    'videos.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.views': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.likes': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.comments': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.comments.update': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'commentId': ParamValue} }
    'videos.comments.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'commentId': ParamValue} }
    'videos.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.visibility': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.videos.visibility': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.videos.index': { paramsTuple?: []; params?: {} }
    'admin.videos.destroyMany': { paramsTuple?: []; params?: {} }
    'admin.users.index': { paramsTuple?: []; params?: {} }
    'admin.users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.users.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.users.role': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  GET: {
    'home': { paramsTuple?: []; params?: {} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'inicio': { paramsTuple?: []; params?: {} }
    'search': { paramsTuple?: []; params?: {} }
    'profile': { paramsTuple?: []; params?: {} }
    'profile.public': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.edit': { paramsTuple?: []; params?: {} }
    'videos.create': { paramsTuple?: []; params?: {} }
    'videos.media': { paramsTuple: [ParamValue,ParamValue]; params: {'folder': ParamValue,'filename': ParamValue} }
    'videos.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.videos.index': { paramsTuple?: []; params?: {} }
    'admin.users.index': { paramsTuple?: []; params?: {} }
    'admin.users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  HEAD: {
    'home': { paramsTuple?: []; params?: {} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'inicio': { paramsTuple?: []; params?: {} }
    'search': { paramsTuple?: []; params?: {} }
    'profile': { paramsTuple?: []; params?: {} }
    'profile.public': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.edit': { paramsTuple?: []; params?: {} }
    'videos.create': { paramsTuple?: []; params?: {} }
    'videos.media': { paramsTuple: [ParamValue,ParamValue]; params: {'folder': ParamValue,'filename': ParamValue} }
    'videos.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.videos.index': { paramsTuple?: []; params?: {} }
    'admin.users.index': { paramsTuple?: []; params?: {} }
    'admin.users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  POST: {
    'new_account.store': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'videos.store': { paramsTuple?: []; params?: {} }
    'videos.views': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.likes': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.comments': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PUT: {
    'profile.update': { paramsTuple?: []; params?: {} }
  }
  DELETE: {
    'profile.destroy': { paramsTuple?: []; params?: {} }
    'videos.comments.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'commentId': ParamValue} }
    'videos.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.videos.destroyMany': { paramsTuple?: []; params?: {} }
  }
  PATCH: {
    'videos.comments.update': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'commentId': ParamValue} }
    'videos.visibility': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.videos.visibility': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.users.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.users.role': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}