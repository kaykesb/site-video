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
    'notifications.index': { paramsTuple?: []; params?: {} }
    'notifications.summary': { paramsTuple?: []; params?: {} }
    'notifications.readAll': { paramsTuple?: []; params?: {} }
    'notifications.read': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'notifications.open': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chat.index': { paramsTuple?: []; params?: {} }
    'chat.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chat.messages': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chat.send': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chat.messages.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'messageId': ParamValue} }
    'chat.read': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chat.start': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile': { paramsTuple?: []; params?: {} }
    'profile.public': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.follow': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.followers': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.followers.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'followerId': ParamValue} }
    'profile.following': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.edit': { paramsTuple?: []; params?: {} }
    'profile.update': { paramsTuple?: []; params?: {} }
    'profile.destroy': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'videos.create': { paramsTuple?: []; params?: {} }
    'videos.media': { paramsTuple: [ParamValue,ParamValue]; params: {'folder': ParamValue,'filename': ParamValue} }
    'videos.store': { paramsTuple?: []; params?: {} }
    'videos.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.share': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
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
    'notifications.index': { paramsTuple?: []; params?: {} }
    'notifications.summary': { paramsTuple?: []; params?: {} }
    'chat.index': { paramsTuple?: []; params?: {} }
    'chat.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chat.messages': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile': { paramsTuple?: []; params?: {} }
    'profile.public': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.followers': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.following': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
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
    'notifications.index': { paramsTuple?: []; params?: {} }
    'notifications.summary': { paramsTuple?: []; params?: {} }
    'chat.index': { paramsTuple?: []; params?: {} }
    'chat.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chat.messages': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile': { paramsTuple?: []; params?: {} }
    'profile.public': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.followers': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.following': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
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
    'notifications.readAll': { paramsTuple?: []; params?: {} }
    'notifications.read': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'notifications.open': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chat.send': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chat.read': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chat.start': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'profile.follow': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'videos.store': { paramsTuple?: []; params?: {} }
    'videos.share': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.views': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.likes': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.comments': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  DELETE: {
    'chat.messages.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'messageId': ParamValue} }
    'profile.followers.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'followerId': ParamValue} }
    'profile.destroy': { paramsTuple?: []; params?: {} }
    'videos.comments.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'commentId': ParamValue} }
    'videos.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.videos.destroyMany': { paramsTuple?: []; params?: {} }
  }
  PUT: {
    'profile.update': { paramsTuple?: []; params?: {} }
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